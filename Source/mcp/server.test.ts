// @vitest-environment node
import { afterAll, beforeAll, expect, it } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSync } from "esbuild";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
// Runs the bundled file as a separate process, as Claude would.
const dir = mkdtempSync(join(tmpdir(), "briefready-mcp-"));
const client = new Client({ name: "test", version: "1" });
beforeAll(async () => {
  const outfile = join(dir, "mcp.cjs");
  buildSync({
    entryPoints: ["mcp/main.ts"],
    platform: "node",
    target: "node20",
    bundle: true,
    outfile,
  });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [outfile],
      cwd: dir,
    }),
  );
}, 30000);
afterAll(async () => {
  await client.close();
  rmSync(dir, { recursive: true, force: true });
});
const call = async (name: string, args: Record<string, unknown>) => {
  const r = (await client.callTool({ name, arguments: args })) as any;
  return { error: !!r.isError, text: r.content[0].text as string };
};
const gym =
  "I run a gym in Pune. Need an app where members can book classes and pay monthly. Budget around 50k.";
it("lists read-only tools", async () => {
  const { tools } = await client.listTools();
  expect(tools.map((t) => t.name)).toEqual([
    "analyze_request",
    "write_brief",
    "check_scope_change",
    "read_whatsapp_chat",
  ]);
  expect(tools.every((t) => t.annotations?.readOnlyHint)).toBe(true);
});
it("returns only exact quotes", async () => {
  const r = JSON.parse(
    (await call("analyze_request", { messages: [gym] })).text,
  );
  expect(r.confirmed.map((x: any) => x.quote)).toContain("Budget around 50k");
  for (const x of [...r.confirmed, ...r.unclear])
    expect(gym).toContain(x.quote);
  expect(r.questions.length).toBeGreaterThan(0);
});
it("writes a brief", async () => {
  const { text } = await call("write_brief", {
    messages: [gym],
    title: "Gym app",
  });
  expect(text).toContain("Gym app");
  expect(text).toContain("To be confirmed");
});
it("finds added work and a changed budget", async () => {
  const r = JSON.parse(
    (
      await call("check_scope_change", {
        messages: ["Build a website with a contact form. Budget is $800."],
        reply: "Add a chatbot. Budget is $950.",
        project_type: "Website",
      })
    ).text,
  );
  expect(r.possible_added_work.join()).toMatch(/chatbot/i);
  expect(r.conflicts.map((x: any) => x.label)).toContain("Budget");
});
it("reads a WhatsApp chat", async () => {
  const chat =
    "12/02/27, 10:16 pm - Asha: Need a logo\n12/02/27, 10:17 pm - Me: ok";
  expect(
    JSON.parse((await call("read_whatsapp_chat", { chat })).text).people,
  ).toEqual(["Asha", "Me"]);
  expect(
    JSON.parse(
      (await call("read_whatsapp_chat", { chat, client: "Asha" })).text,
    ).text,
  ).toBe("Need a logo");
});
it("explains bad input", async () => {
  expect(
    (await call("analyze_request", { messages: ["x".repeat(15001)] })).error,
  ).toBe(true);
  expect((await call("analyze_request", { messages: [] })).error).toBe(true);
  expect((await call("read_whatsapp_chat", { chat: "hello" })).error).toBe(
    true,
  );
});
it("does not cut words in conflict quotes", async () => {
  const messages = [
    "Bhaiya ek website chahiye mere bakery ke liye, budget 25 hazaar hai.",
  ];
  const r = JSON.parse(
    (await call("check_scope_change", { messages, reply: "Budget 20k hai." }))
      .text,
  );
  expect(r.conflicts[0].quotes).toEqual([
    "ek website chahiye mere bakery ke liye, budget 25 hazaar",
    "Budget 20k",
  ]);
});
