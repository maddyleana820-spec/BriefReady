// BriefReady as MCP tools. Runs on this computer over stdio and makes no network calls.
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { format, tones } from "../src/model.js";
import {
  create,
  presets,
  report,
  review,
  revise,
  score,
  type Preset,
} from "../src/projects.js";
import { from, parseChat, senders } from "../src/transfer.js";

const LIMIT = 15000;
const messages = z
  .array(z.string().trim().min(1))
  .min(1)
  .max(50)
  .describe(
    "The client's own messages, oldest first, word for word. Do not summarise or translate them.",
  );
const project_type = z
  .enum(presets)
  .default("General")
  .describe("Adds questions specific to this kind of project.");
const note =
  "Rule-based reading, not AI. Every quote is the client's exact wording. Rules can miss or misread phrases, so check the result against the messages.";

function read(list: string[], type: Preset, title = "") {
  if (list.join("\n\n").length > LIMIT)
    throw Error("Use up to 15,000 characters of client messages.");
  return review(list, type, title);
}
function summary(r: ReturnType<typeof review>) {
  const pick = (status: string) =>
    r.rows.filter((x) => !x.resolved && x.status === status);
  const s = score(r);
  return {
    readiness: `${s.value}% (${s.done} of ${s.total} points confirmed)`,
    confirmed: pick("Confirmed").map((x) => ({
      point: x.label,
      quote: x.quote,
    })),
    unclear: pick("Unclear").map((x) => ({
      point: x.label,
      quote: x.quote,
      ask: x.question,
    })),
    missing: pick("Missing").map((x) => ({ point: x.label, ask: x.question })),
    questions: r.questions.map((q) => ({ priority: "P" + q.p, text: q.text })),
  };
}
const json = (value: object) => ({
  content: [
    {
      type: "text" as const,
      text: JSON.stringify({ ...value, note }, null, 2),
    },
  ],
});
const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};

export function createServer() {
  const server = new McpServer({ name: "briefready", version: "2.0.0" });
  server.registerTool(
    "analyze_request",
    {
      title: "Analyze a client request",
      description:
        "Find what a client has confirmed, what is unclear and what is missing from their messages, with exact quotes and the questions to ask next. Reads English, Hinglish and basic Hindi.",
      inputSchema: { messages, project_type },
      annotations,
    },
    async (a) => json(summary(read(a.messages, a.project_type))),
  );
  server.registerTool(
    "write_brief",
    {
      title: "Write a project brief",
      description:
        "Turn client messages into a brief, checklist and client questions, ready to send. Undecided points say “To be confirmed”.",
      inputSchema: {
        messages,
        project_type,
        title: z.string().trim().max(200).default("").describe("Project name."),
        style: z.enum(tones as [string, ...string[]]).default(tones[2]),
      },
      annotations,
    },
    async (a) => ({
      content: [
        {
          type: "text",
          text: format(read(a.messages, a.project_type, a.title), a.style),
        },
      ],
    }),
  );
  server.registerTool(
    "check_scope_change",
    {
      title: "Check a reply for scope changes",
      description:
        "Compare a new client reply with the original request. Lists possible added work, contradictions such as two budgets, and open risks.",
      inputSchema: {
        messages,
        reply: z
          .string()
          .trim()
          .min(1)
          .describe("The new reply, word for word."),
        project_type,
      },
      annotations,
    },
    async (a) => {
      const before = create(read(a.messages, a.project_type), a.project_type);
      const after = revise(
        before,
        read([...a.messages, a.reply], a.project_type),
        "Before reply",
      );
      const r = report(after);
      return json({
        possible_added_work: r.additions,
        conflicts: r.conflicts,
        risks: r.risks.map(({ label, impact, question }) => ({
          point: label,
          impact,
          ask: question,
        })),
        readiness: {
          before: score(before.review).value + "%",
          after: score(after.review).value + "%",
        },
      });
    },
  );
  server.registerTool(
    "read_whatsapp_chat",
    {
      title: "Read a WhatsApp export",
      description:
        "Get one person's messages from the text of a WhatsApp “Export chat” file. Leave out client to list who is in the chat.",
      inputSchema: {
        chat: z.string().min(1).max(2_000_000).describe("The exported text."),
        client: z.string().optional().describe("Exact name of the client."),
      },
      annotations,
    },
    async (a) => {
      const chat = parseChat(a.chat);
      const people = senders(chat);
      if (!people.length)
        throw Error(
          "No WhatsApp messages found. Use the .txt from Export chat.",
        );
      if (!a.client) return json({ people });
      if (!people.includes(a.client))
        throw Error("Not in this chat. People: " + people.join(", "));
      return json({ client: a.client, text: from(chat, a.client) });
    },
  );
  return server;
}
