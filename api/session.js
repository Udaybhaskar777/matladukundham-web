import postgres from "postgres";
import { run } from "../server/core.js";

let sql;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (
    req.method !== "POST" ||
    !req.headers["content-type"]?.startsWith("application/json")
  ) {
    return res.status(405).json({
      error: "JSON POST required",
    });
  }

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

  if (!ip || !DATABASE_URL || !NETWORK_SECRET || !ADMIN_PASSWORD) {
    return res.status(503).json({
      error: "Server setup incomplete",
    });
  }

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
          decodeURIComponent(url.password)
        )
      ) {
        throw new Error();
      }
    } catch {
      return res.status(503).json({
        error: "Service unavailable (DB-URL)",
      });
    }

    sql ??= postgres(DATABASE_URL, {
      prepare: false,
      max: 2,
      connect_timeout: 8,
      idle_timeout: 15,
      ssl: "require",
    });

    const result = await sql.begin((tx) =>
      run(
        (s, args = []) => tx.unsafe(s, args),
        req.body,
        ip,
        VERCEL
          ? req.headers["x-vercel-ip-country"] || "—"
          : "—",
        NETWORK_SECRET,
        ADMIN_PASSWORD
      )
    );

    return res.status(200).json(result);
  } catch (e) {
    if (e?.codeHTTP) {
      return res.status(e.codeHTTP).json({
        error: e.message,
      });
    }

    const code = String(e?.code ?? e?.cause?.code ?? "");
    const message = String(e?.message || "");

    let reason = "SERVER";

    if (/tenant or user not found/i.test(message)) {
      reason = "DB-PROJECT";
    } else if (
      ["28P01", "28000"].includes(code) ||
      /password authentication failed/i.test(message)
    ) {
      reason = "DB-AUTH";
    } else if (
      ["42P01", "3F000", "42703"].includes(code)
    ) {
      reason = "DB-SCHEMA";
    } else if (code === "42501") {
      reason = "DB-PERMISSION";
    } else if (
      [
        "ENOTFOUND",
        "EAI_AGAIN",
        "ENETUNREACH",
        "ECONNREFUSED",
        "CONNECT_TIMEOUT",
        "ETIMEDOUT",
        "ECONNRESET",
        "CONNECTION_CLOSED",
      ].includes(code)
    ) {
      reason = "DB-CONNECT";
    } else if (["53300", "57P03"].includes(code)) {
      reason = "DB-BUSY";
    } else if (/SSL|TLS|CERT/.test(code)) {
      reason = "DB-TLS";
    } else if (
      ["ERR_INVALID_URL", "ERR_INVALID_ARG_VALUE"].includes(code)
    ) {
      reason = "DB-URL";
    }

    console.error(
      "Matladukundham session",
      reason,
      /^[A-Z0-9_]{4,32}$/.test(code) ? code : "UNKNOWN"
    );

    return res.status(503).json({
      error: `Service unavailable (${reason})`,
    });
  }
}