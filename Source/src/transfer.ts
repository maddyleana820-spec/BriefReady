import type { Book, Project } from "./projects";
export type ChatMessage = { from: string; text: string };
const stamp =
  /^\u200e?\[?(\d{1,4}[\/.-]\d{1,2}[\/.-]\d{1,4}),? +(\d{1,2}[:.]\d{2}(?:[:.]\d{2})?(?:[\s\u202f\u00a0]?[ap]\.?m\.?)?)\]?(?: -)? /i;
const system =
  /end-to-end encrypted|<media omitted>|(?:image|video|audio|sticker|document) omitted|this message was deleted|you deleted this message|missed (?:voice|video) call/i;
/** Read a WhatsApp "Export chat" text file (Android and iPhone layouts). */
export function parseChat(raw: string): ChatMessage[] {
  const out: ChatMessage[] = [];
  let open = false;
  for (const line of raw.replace(/\r/g, "").split("\n")) {
    const head = line.match(stamp);
    if (!head) {
      if (open && out.length) out[out.length - 1].text += "\n" + line;
      continue;
    }
    const m = line.slice(head[0].length).match(/^([^:]{1,80}): ([\s\S]*)$/);
    open = !!m && !system.test(m[2]);
    if (open) out.push({ from: m![1].trim(), text: m![2] });
  }
  return out
    .map((x) => ({ ...x, text: x.text.replace(/\u200e/g, "").trim() }))
    .filter((x) => x.text);
}
export const senders = (chat: ChatMessage[]) => [
  ...new Set(chat.map((x) => x.from)),
];
export const from = (chat: ChatMessage[], name: string) =>
  chat
    .filter((x) => x.from === name)
    .map((x) => x.text)
    .join("\n");

export const backup = (book: Book) =>
  JSON.stringify({
    app: "briefready",
    format: 1,
    at: new Date().toISOString(),
    book,
  });
const line = (x: any) =>
  x &&
  typeof x.text === "string" &&
  typeof x.checked === "boolean" &&
  typeof x.p === "number";
const row = (x: any) =>
  x &&
  ["label", "status", "question", "quote"].every(
    (k) => typeof x[k] === "string",
  ) &&
  ["priority", "a", "b"].every((k) => typeof x[k] === "number");
const okReview = (r: any) =>
  r &&
  typeof r.title === "string" &&
  Array.isArray(r.messages) &&
  r.messages.every((m: any) => typeof m === "string") &&
  Array.isArray(r.rows) &&
  r.rows.every(row) &&
  Array.isArray(r.list) &&
  r.list.every(line) &&
  Array.isArray(r.questions) &&
  r.questions.every(line) &&
  r.fields &&
  typeof r.fields === "object" &&
  Object.values(r.fields).every((v) => typeof v === "string");
const okApproval = (a: any) =>
  a === undefined ||
  a === null ||
  ["name", "channel", "note", "at"].every((k) => typeof a[k] === "string");
const okRevision = (v: any) =>
  v &&
  typeof v.time === "number" &&
  typeof v.preset === "string" &&
  okApproval(v.approval) &&
  okReview(v.review);
export function readBackup(raw: string): Book {
  let data: any;
  try {
    data = JSON.parse(raw);
  } catch {
    throw Error("This file is not a BriefReady backup.");
  }
  const list = data?.app === "briefready" && data.book?.projects;
  if (
    !Array.isArray(list) ||
    !list.every(
      (p) =>
        okRevision(p) &&
        typeof p.id === "string" &&
        Array.isArray(p.versions) &&
        p.versions.every(
          (v: any) => okRevision(v) && typeof v.reason === "string",
        ),
    )
  )
    throw Error("This file is not a BriefReady backup, or it is damaged.");
  return { active: String(data.book.active || ""), projects: list };
}
/** Add a backup to the current library. The newer copy of a project wins. */
export function merge(current: Book, incoming: Book): Book {
  const map = new Map<string, Project>();
  for (const p of [...current.projects, ...incoming.projects]) {
    const old = map.get(p.id);
    if (!old || p.time > old.time) map.set(p.id, p);
  }
  const projects = [...map.values()].filter((p) => p.review.messages.length);
  return {
    projects,
    active: projects.some((p) => p.id === current.active)
      ? current.active
      : projects[0]?.id || "",
  };
}
