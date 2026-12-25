// Local copy of the hosted site: npx vite build && node cloud/dev.mjs
// Uses an in-memory database, so accounts vanish when it stops.
import http from "node:http";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { handle, schema } from "./app.ts";
const port = Number(process.env.PORT || 4555);
const db = new PGlite();
for (const s of schema) await db.query(s);
const env = {
  key: "ab".repeat(32), // development only
  query: async (t, v = []) => (await db.query(t, v)).rows,
};
const { value: csp } = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url)),
).headers[0].headers[0];
http
  .createServer(async (req, res) => {
    res.setHeader("Content-Security-Policy", csp);
    if (!req.url.startsWith("/api/")) {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(readFileSync(new URL("../dist/index.html", import.meta.url)));
      return;
    }
    const parts = [];
    for await (const c of req) parts.push(c);
    const r = await handle(
      new Request("http://" + req.headers.host + req.url, {
        method: req.method,
        headers: req.headers,
        body: req.method === "POST" ? Buffer.concat(parts) : undefined,
      }),
      env,
    );
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(await r.text());
  })
  .listen(port, "127.0.0.1", () =>
    console.log("Hosted preview at http://127.0.0.1:" + port),
  );
