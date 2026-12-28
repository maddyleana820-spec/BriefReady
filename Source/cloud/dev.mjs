// Local copy of the hosted site: npx vite build && node cloud/dev.mjs
// Uses an in-memory database, so accounts vanish when it stops.
import http from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { buildSync } from "esbuild";
const root = new URL("../", import.meta.url);
for (const [from, to] of [
  ["mcp/http.ts", "dist/dev-mcp.mjs"],
  ["cloud/app.ts", "dist/dev-app.mjs"],
  ["cloud/provider.ts", "dist/dev-provider.mjs"],
])
  buildSync({
    absWorkingDir: fileURLToPath(root),
    entryPoints: [from],
    bundle: true,
    platform: "node",
    format: "esm",
    outfile: to,
    banner: {
      js: 'import{createRequire}from"node:module";const require=createRequire(import.meta.url);',
    },
  });
const { handle, schema } = await import("../dist/dev-app.mjs");
const { provider } = await import("../dist/dev-provider.mjs");
const { handleMcp } = await import("../dist/dev-mcp.mjs");
const port = Number(process.env.PORT || 4555);
const db = new PGlite();
for (const s of schema) await db.query(s);
const env = {
  key: "ab".repeat(32), // development only
  ...provider(process.env),
  // FAKE_AI=1 gives fixed replies, to test the screens without an AI service.
  ...(process.env.FAKE_AI && {
    by: process.env.FAKE_AI === "Gemini" ? "Gemini" : "Claude",
    ai: async ({ system }) =>
      system.includes("List only project details")
        ? {
            items: [
              {
                quote: "a diet plan section",
                label: "Feature",
                clear: false,
                question: "Who writes the diet plans?",
              },
              {
                quote: "words the client never wrote",
                label: "Feature",
                clear: true,
                question: "",
              },
            ],
            doubts: [{ quote: "Budget 40k", reason: "Test doubt." }],
          }
        : system.includes("screenshot of a chat")
          ? {
              messages: [
                { side: "left", text: "Need a logo, budget 8k" },
                { side: "right", text: "Sure, by when?" },
                { side: "left", text: "By 5 March" },
              ],
            }
          : { answer: "Test reply.", quotes: ["Budget 40k", "made up"] },
  }),
  google: process.env.GOOGLE_CLIENT_ID
    ? {
        id: process.env.GOOGLE_CLIENT_ID,
        secret: process.env.GOOGLE_CLIENT_SECRET,
        // GOOGLE_API points the token exchange at a stand-in, for tests.
        api: process.env.GOOGLE_API,
      }
    : undefined,
  query: async (t, v = []) => (await db.query(t, v)).rows,
};
const { value: csp } = JSON.parse(
  readFileSync(new URL("../vercel.json", import.meta.url)),
).headers[0].headers[0];
const files = {
  "/preview.png": "image/png",
  "/robots.txt": "text/plain; charset=utf-8",
  "/llms.txt": "text/plain; charset=utf-8",
  "/sitemap.xml": "application/xml",
};
http
  .createServer(async (req, res) => {
    res.setHeader("Content-Security-Policy", csp);
    const type = files[req.url];
    if (type) {
      res.setHeader("Content-Type", type);
      res.end(readFileSync(new URL("../public" + req.url, import.meta.url)));
      return;
    }
    if (!req.url.startsWith("/api/") && req.url !== "/mcp") {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(readFileSync(new URL("../dist/index.html", import.meta.url)));
      return;
    }
    const parts = [];
    for await (const c of req) parts.push(c);
    const request = new Request("http://" + req.headers.host + req.url, {
      method: req.method,
      headers: req.headers,
      body: req.method === "POST" ? Buffer.concat(parts) : undefined,
    });
    const r =
      req.url === "/mcp"
        ? await handleMcp(request)
        : await handle(request, env);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    res.end(await r.text());
  })
  .listen(port, "127.0.0.1", () =>
    console.log("Hosted preview at http://127.0.0.1:" + port),
  );
