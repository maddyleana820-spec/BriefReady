// @vitest-environment node
import { expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { handleMcp } from "./http";
const url = "https://brief.test/mcp";
const send = (body: string, method = "POST", headers = {}) =>
  handleMcp(
    new Request(url, {
      method,
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: method === "POST" ? body : undefined,
    }),
  );
it("works with a standard MCP client over HTTP", async () => {
  const client = new Client({ name: "test", version: "1" });
  await client.connect(
    new StreamableHTTPClientTransport(new URL(url), {
      fetch: (u, init) => handleMcp(new Request(u, init)),
    }),
  );
  expect((await client.listTools()).tools).toHaveLength(4);
  const r = (await client.callTool({
    name: "analyze_request",
    arguments: { messages: ["Build a website. Budget is 2 lakh."] },
  })) as any;
  expect(r.content[0].text).toContain("2 lakh");
  await client.close();
});
it("answers a single call from the website without a session", async () => {
  const r = await send(
    JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: {
        name: "write_brief",
        arguments: { messages: ["Need a logo."] },
      },
    }),
  );
  expect(r.status).toBe(200);
  expect((await r.json()).result.content[0].text).toContain("logo");
});
it("refuses bad requests and guides browsers", async () => {
  expect((await send("nope")).status).toBe(400);
  expect((await send("[]")).status).toBe(400);
  expect((await send("x".repeat(1_000_001))).status).toBe(413);
  expect((await send("", "GET")).status).toBe(405);
  expect((await send("", "DELETE")).status).toBe(405);
  expect(
    (await send("", "GET", { accept: "text/html" })).headers.get("location"),
  ).toBe("/#connect");
});
