import { analyze, type Finding } from "./analyze.js";
import { hinglish } from "./hinglish.js";
export const tabs = [
  "Scope audit",
  "Draft brief",
  "Checklist",
  "Questions",
] as const;
export type Tab = (typeof tabs)[number];
export const tones = [
  "Concise chat",
  "Polite email",
  "Markdown",
  "Hinglish questions",
];
export type Line = { text: string; checked: boolean; p: number };
export function build(
  messages: string[],
  rows: Finding[] = analyze(messages.join("\n\n")),
) {
  const active = rows.filter((r) => !r.resolved);
  const facts = active.filter((r) => r.status === "Confirmed");
  const open = active.filter((r) => r.status !== "Confirmed");
  const by = (...labels: string[]) =>
    [
      ...new Set(
        facts.filter((r) => labels.includes(r.label)).map((r) => r.quote),
      ),
    ].join(" · ") || "To be confirmed";
  const fields: Record<string, string> = {
    "Project overview": by("Deliverable"),
    "Pages & features": by(
      "Page scope",
      "Feature",
      "Scope detail",
      "Menu interaction",
      "Form destination",
    ),
    "Look & feel": by("Design direction"),
    Timeline: by("Timeline", "Target date"),
    "Budget & platform": by("Budget", "Price range", "Platform"),
    Responsibilities: by("Content owner", "Responsibility"),
    "Handoff & acceptance": by("Handoff", "Acceptance"),
    "Open decisions":
      open
        .map(
          (r) =>
            r.label +
            (r.quote ? " (“" + r.quote + "”)" : "") +
            " — To be confirmed",
        )
        .join("\n") || "Review with the client.",
  };
  const no = [...new Set(rows.filter((r) => r.out).map((r) => r.quote))];
  if (no.length) fields["Not included"] = no.join(" · ");
  const list: Line[] = [
    ...new Set([
      ...facts
        .filter((r) =>
          [
            "Page scope",
            "Deliverable",
            "Feature",
            "Handoff",
            "Menu interaction",
            "Form destination",
          ].includes(r.label),
        )
        .map((r) => r.quote),
      ...open.map(
        (r) =>
          r.label +
          (r.quote ? " (“" + r.quote + "”)" : "") +
          " — To be confirmed",
      ),
    ]),
  ].map((text) => ({ text, p: 0, checked: false }));
  const questions: Line[] = [];
  for (const r of open.sort((a, b) => a.priority - b.priority)) {
    const text = r.question || "Could you clarify “" + r.quote + "”?";
    if (!questions.some((q) => q.text === text))
      questions.push({ text, p: r.priority, checked: questions.length < 7 });
  }
  return { title: "", messages, rows, fields, list, questions, dirty: false };
}
export type Review = ReturnType<typeof build>;
export function format(s: Review, tone: string, tab?: Tab) {
  const md = tone === tones[2],
    mail = tone === tones[1],
    hi = tone === tones[3];
  const sections = [
    [
      s.title ? "Project brief — " + s.title : "Project brief",
      Object.entries(s.fields)
        .map(
          ([k, v]) =>
            (md ? "**" + k + "**" : k) + "\n" + (v.trim() || "To be confirmed"),
        )
        .join("\n\n"),
    ],
    [
      "Deliverables checklist",
      s.list
        .filter((x) => x.text.trim())
        .map((x) => "- [" + (x.checked ? "x" : " ") + "] " + x.text)
        .join("\n"),
    ],
    [
      "Client questions",
      s.questions
        .filter((x) => x.checked && x.text.trim())
        .sort((a, b) => a.p - b.p)
        .map(
          (x, i) =>
            i +
            1 +
            ". " +
            (mail || hi ? "" : "[P" + x.p + "] ") +
            (hi ? hinglish(x.text) : x.text),
        )
        .join("\n"),
    ],
  ];
  const body = sections
    .filter(([, text], i) => text && (!tab || tabs[i + 1] === tab))
    .map(([k, v]) => (md ? "## " : "") + k + "\n\n" + v)
    .join("\n\n");
  return !body
    ? ""
    : mail
      ? "Hi,\n\nThanks for sharing the details. Could you review the points below so we can agree on the scope?\n\n" +
        body +
        "\n\nMany thanks!"
      : body;
}
