// The same tools over HTTP, so any AI app can use them by address.
// No account, no database and no stored messages: each request stands alone.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createServer } from "./server.js";

const LIMIT = 1_000_000;
const open = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id, Mcp-Method, Mcp-Name",
  "Cache-Control": "no-store",
};
const refuse = (status: number, message: string) =>
  Response.json(
    { jsonrpc: "2.0", id: null, error: { code: -32000, message } },
    { status, headers: { ...open, Allow: "POST, OPTIONS" } },
  );

export async function handleMcp(request: Request): Promise<Response> {
  if (request.method === "OPTIONS")
    return new Response(null, { status: 204, headers: open });
  if (request.method !== "POST") {
    // Someone opened the address in a browser: show the page that explains it.
    if (
      request.method === "GET" &&
      (request.headers.get("accept") || "").includes("text/html")
    )
      return new Response(null, {
        status: 302,
        headers: { Location: "/#connect" },
      });
    return refuse(405, "Send MCP requests with POST.");
  }
  const body = await request.text();
  if (body.length > LIMIT) return refuse(413, "Send up to 1 MB.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return refuse(400, "The request is not valid JSON.");
  }
  if (Array.isArray(parsed)) return refuse(400, "Send one request at a time.");
  const server = createServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  try {
    await server.connect(transport);
    const response = await transport.handleRequest(
      new Request(request.url, {
        method: "POST",
        headers: request.headers,
        body,
      }),
      { parsedBody: parsed },
    );
    const headers = new Headers(response.headers);
    for (const [k, v] of Object.entries(open)) headers.set(k, v);
    return new Response(await response.text(), {
      status: response.status,
      headers,
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : "MCP failed");
    return refuse(500, "Something went wrong. Try again.");
  } finally {
    await server.close();
  }
}
