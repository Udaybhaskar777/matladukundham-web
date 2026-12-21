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
  const { DATABASE_URL, NETWORK_SECRET, ADMIN_PASSWORD, VERCEL } = process.env;
  const ip = VERCEL
    ? req.headers["x-forwarded-for"]?.split(",")[0].trim()
    : req.socket.remoteAddress;
  if (!ip || !DATABASE_URL || !NETWORK_SECRET || !ADMIN_PASSWORD)
    return res.status(503).json({ error: "Server setup incomplete" });
  try {
    sql ??= postgres(DATABASE_URL, {
      prepare: false,
      max: 2,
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
    res
      .status(e.codeHTTP || 500)
      .json({ error: e.codeHTTP ? e.message : "Service unavailable" });
  }
}
