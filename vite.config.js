import { liveDev } from "./server/local.js";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { run } from "./server/core.js";
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "local-chat",
      async configureServer(server) {
        liveDev(server);
        const { PGlite } = await import("@electric-sql/pglite");
        const db = new PGlite();
        await db.exec(readFileSync("schema.sql", "utf8"));
        const secret = randomUUID();
        server.middlewares.use("/api/session", async (req, res) => {
          res.setHeader("content-type", "application/json");
          try {
            let body = "";
            for await (const part of req) body += part;
            const result = await db.transaction((tx) =>
              run(
                async (s, args) => (await tx.query(s, args)).rows,
                JSON.parse(body),
                req.socket.remoteAddress,
                "Local",
                secret,
                "local-demo",
              ),
            );
            res.end(JSON.stringify(result));
          } catch (e) {
            if (!e.codeHTTP) console.error(e);
            res.statusCode = e.codeHTTP || 500;
            res.end(JSON.stringify({ error: e.message }));
          }
        });
      },
    },
  ],
});
