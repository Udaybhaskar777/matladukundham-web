import postgres from "postgres";
import { run } from "../server/core.js";
let sql;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  )
    return res.status(405).json({ error: "JSON POST required" });
  const {
    DATABASE_URL: rawUrl,
    NETWORK_SECRET,
    ADMIN_PASSWORD,
    VERCEL,
  } = process.env;
  const DATABASE_URL = rawUrl?.trim();
  const ip = VERCEL
    ? req.headers["x-forwarded-for"]?.split(",")[0].trim()
    : req.socket.remoteAddress;
  if (!ip || !DATABASE_URL || !NETWORK_SECRET || !ADMIN_PASSWORD)
    return res.status(503).json({ error: "Server setup incomplete" });
  try {
    let url;
    try {
      url = new URL(DATABASE_URL);
      if (
        !["postgres:", "postgresql:"].includes(url.protocol) ||
        !url.hostname ||
        !url.username ||
        !url.password ||
        url.hash ||
        /YOUR[-_]?(?:NEW[-_]|DATABASE[-_])?PASSWORD/i.test(
          decodeURIComponent(url.password),
        )
      )
        throw Error();
    } catch {
      return res.status(503).json({ error: "Service unavailable (DB-URL)" });
    }
    sql ??= postgres(DATABASE_URL, {
      prepare: false,
      max: 4,
      connect_timeout: 8,
      idle_timeout: 15,
      ssl: "require",
    });
    const result = await sql.begin((tx) =>
      run(
        (s, args = []) => tx.unsafe(s, args),
        req.body,
        ip,
        VERCEL ? req.headers["x-vercel-ip-country"] || "—" : "—",
        NETWORK_SECRET,
        ADMIN_PASSWORD,
      ),
    );
    res.json(result);
  } catch (e) {
    if (e?.codeHTTP) return res.status(e.codeHTTP).json({ error: e.message });
    const code = String(e?.code ?? e?.cause?.code ?? "");
    const message = String(e?.message || "");
    const reason = /tenant or user not found/i.test(message)
      ? "DB-PROJECT"
      : ["28P01", "28000"].includes(code) ||
          /password authentication failed/i.test(message)
        ? "DB-AUTH"
        : ["42P01", "3F000", "42703"].includes(code)
          ? "DB-SCHEMA"
          : code === "42501"
            ? "DB-PERMISSION"
            : [
                  "ENOTFOUND",
                  "EAI_AGAIN",
                  "ENETUNREACH",
                  "ECONNREFUSED",
                  "CONNECT_TIMEOUT",
                  "ETIMEDOUT",
                  "ECONNRESET",
                  "CONNECTION_CLOSED",
                ].includes(code)
              ? "DB-CONNECT"
              : ["53300", "57P03"].includes(code)
                ? "DB-BUSY"
                : /SSL|TLS|CERT/.test(code)
                  ? "DB-TLS"
                  : /^(ERR_INVALID_URL|ERR_INVALID_ARG_VALUE)$/.test(code)
                    ? "DB-URL"
                    : "SERVER";
    console.error(
      "Matladukundham session",
      reason,
      /^[A-Z0-9_]{4,32}$/.test(code) ? code : "UNKNOWN",
    );
    return res
      .status(503)
      .json({ error: "Service unavailable (" + reason + ")" });
  }
}
