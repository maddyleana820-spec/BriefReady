import { analyze, samples, type Finding } from "./analyze.js";
import { build, type Review } from "./model.js";
import type { Extra, Quote } from "./quote.js";
import type { Effort, Invoice, Party, Signoff } from "./business.js";

export const presets = [
  "General",
  "Website",
  "Mobile app",
  "Branding",
  "E-commerce",
  "Video",
] as const;
export type Preset = (typeof presets)[number];
const prompts: Record<Preset, [string, RegExp, string][]> = {
  General: [],
  Website: [
    [
      "Hosting",
      /\b(hosting|hosted|domain)\b/i,
      "Who will arrange hosting and domain access?",
    ],
    [
      "Device support",
      /mobile.friendly|responsive|desktop|tablet/i,
      "Which devices and browsers must we support?",
    ],
  ],
  "Mobile app": [
    [
      "Operating systems",
      /android|ios|iphone/i,
      "Which operating systems and versions should we support?",
    ],
    [
      "Store release",
      /app store|play store|store submission/i,
      "Who will submit the app and provide publisher access?",
    ],
  ],
  Branding: [
    [
      "File formats",
      /\b(svg|ai|eps|png|pdf)\b/i,
      "Which vector, print and digital file formats do you need?",
    ],
    [
      "Usage rights",
      /rights|licen[sc]e|ownership/i,
      "Where will the brand be used and which rights need to transfer?",
    ],
  ],
  "E-commerce": [
    [
      "Product catalog",
      /\d+ (?:products|skus|items)/i,
      "How many products and variants must be ready at launch?",
    ],
    [
      "Payment provider",
      /stripe|paypal|razorpay|square/i,
      "Which provider should process payments?",
    ],
    [
      "Fulfillment",
      /shipping|pickup|delivery zones/i,
      "How will orders be delivered or collected?",
    ],
  ],
  Video: [
    [
      "Runtime",
      /\d+ (?:minutes?|seconds?|mins?|secs?)/i,
      "How long should the final cut be?",
    ],
    [
      "Delivery formats",
      /16:9|9:16|1080p|4k|vertical|landscape/i,
      "What aspect ratios and resolutions do you need?",
    ],
  ],
};
export function review(
  messages: string[],
  preset: Preset = "General",
  title = "",
  previous: Finding[] = [],
) {
  const raw = messages.join("\n\n");
  let at = 0;
  const replies = messages.slice(0, -1).map((m) => (at += m.length + 2));
  // Something the freelancer put back stays, whatever the reply said.
  const kept = previous
    .filter(
      (x) =>
        x.out === false &&
        !x.resolved &&
        raw.slice(x.a, x.b) === x.quote &&
        x.status !== "Confirmed",
    )
    .map((x) => x.a);
  let rows = analyze(raw, replies, kept);
  if (["Video", "Branding"].includes(preset))
    rows = rows.filter(
      (r) =>
        !(
          r.status === "Missing" &&
          ["Functionality", "Page list"].includes(r.label)
        ),
    );
  for (const [label, re, question] of prompts[preset]) {
    if (!re.test(raw))
      rows.push({
        label,
        status: "Missing",
        quote: "",
        question,
        priority: 1,
        a: -1,
        b: -1,
      });
  }
  // Findings added by hand or by AI stay while their exact words are still there.
  for (const x of previous)
    if (
      x.added &&
      !x.resolved &&
      raw.slice(x.a, x.b) === x.quote &&
      !rows.some((r) => r.a >= 0 && x.a < r.b && x.b > r.a)
    )
      rows.push(x);
  // "Not wanted" stays with the exact words it was set on. A new mention is new.
  const out = previous.filter((x) => x.out && raw.slice(x.a, x.b) === x.quote);
  rows = rows.map((r) =>
    // Unless the client has since said yes to it.
    !(r.resolved && r.out === false) && out.some((x) => x.a < r.b && x.b > r.a)
      ? { ...r, out: true, resolved: true }
      : r,
  );
  const result = build(messages, settle(rows));
  result.title = title;
  return result;
}
/** Questions about a form or menu make no sense once that work is not wanted. */
function settle(rows: Finding[]) {
  const needs: Record<string, RegExp> = {
    "Form destination": /form|sign.?up/i,
    "Menu interaction": /menu/i,
  };
  return rows.map((r) => {
    const re = r.status === "Missing" && needs[r.label];
    if (!re) return r;
    const gone =
      rows.some((x) => x.out && re.test(x.quote)) &&
      !rows.some((x) => !x.resolved && x.quote && re.test(x.quote));
    return gone === !!r.resolved ? r : { ...r, resolved: gone };
  });
}
/** Take work out of the project, or put it back. Every mention of the same words follows. */
export function wanted(r: Review, i: number, yes: boolean) {
  const words = norm(r.rows[i].quote);
  const next = build(
    r.messages,
    settle(
      r.rows.map((x) =>
        x.quote && norm(x.quote) === words && !!x.out === yes
          ? { ...x, out: !yes, resolved: !yes }
          : x,
      ),
    ),
  );
  next.title = r.title;
  return next;
}
export type Approval = {
  name: string;
  channel: string;
  note: string;
  at: string;
  receipt?: string;
};
export type Link = {
  token: string;
  brief: string;
  applied?: string;
  /** The business name the client's page shows now. */
  by?: string;
};
export type Payment = { name: string; amount: number; at: string };
export type Revision = {
  review: Review;
  preset: Preset;
  approval?: Approval;
  quote?: Quote;
  time: number;
};
export type Version = Revision & { reason: string };
export type Project = Revision & {
  id: string;
  versions: Version[];
  share?: Link;
  extras?: Extra[];
  /** Payments the freelancer says have arrived. */
  paid?: Payment[];
  /** The day each payment is due, by its name. */
  due?: Record<string, string>;
  effort?: Effort;
  invoices?: Invoice[];
  signoffs?: Signoff[];
  /** The last details typed on an invoice for this project. */
  bill?: {
    from: Party;
    to: Party;
    state: string;
    sac: string;
    across: boolean;
  };
};
export type Book = { active: string; projects: Project[] };
export const uuid = () => crypto.randomUUID();
export function create(r: Review, preset: Preset = "General"): Project {
  return { id: uuid(), review: r, preset, versions: [], time: Date.now() };
}
export function migrate(stored?: Review & { library?: Book }): Book {
  if (stored?.library) return stored.library;
  const p = create(stored || build([Object.values(samples)[0]]));
  return { active: p.id, projects: [p] };
}
export function nameOf(r: Review) {
  return (
    r.title ||
    Object.keys(samples).find(
      (_, i) => Object.values(samples)[i] === r.messages[0],
    ) ||
    guess(r) ||
    [...(r.messages[0] || "")].slice(0, 52).join("") ||
    "Untitled project"
  );
}
const trades =
  /\b(gym|bakery|caf[eé]|coffee shop|restaurant|salon|spa|clinic|hospital|dentist|school|college|coaching (?:centre|center|classes)|tuition|boutique|jewellery|flower shop|print shop|medical shop|grocery|hotel|homestay|travel agency|photography|studio|yoga|wedding|ngo|temple|farm|library|canteen|law firm|real estate|startup|dance academy|cricket academy|kirana)\b/i;
/** A short name from the client's own words, such as "Gym app". */
function guess(r: Review) {
  const work = r.rows.find(
    (x) => x.label === "Deliverable" && !x.resolved && x.quote,
  );
  if (!work) return "";
  const what = work.quote
    .replace(
      /^(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|multi)[ -]pages? /i,
      "",
    )
    .replace(/ for (?:our|my|the) /i, ", ");
  const [, trade = ""] = r.messages[0]?.match(trades) || [];
  const name =
    trade && !what.toLowerCase().includes(trade.toLowerCase())
      ? trade + " " + what
      : what;
  return name[0].toUpperCase() + name.slice(1);
}
export function snapshot(p: Project, reason: string): Version {
  const { review, preset, approval, quote, time } = p;
  return { review, preset, approval, quote, time, reason };
}
export function revise(
  p: Project,
  r: Review,
  reason = "",
  preset = p.preset,
): Project {
  const archive = p.approval ? "Approved brief" : reason;
  const versions = archive ? [...p.versions, snapshot(p, archive)] : p.versions;
  return {
    ...p,
    versions,
    review: r,
    approval: undefined,
    time: Date.now(),
    preset,
  };
}
export function score(r: Review) {
  const live = r.rows.filter((x) => !x.resolved);
  const done = live.filter((x) => x.status === "Confirmed").length;
  return {
    done,
    total: live.length,
    value: live.length ? Math.round((done / live.length) * 100) : 0,
  };
}
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const key = (r: Finding) => r.label + "|" + norm(r.quote);
const label = (r: Finding) => r.label + (r.quote ? " · “" + r.quote + "”" : "");
const scope = [
  "Feature",
  "Page scope",
  "Deliverable",
  "Handoff",
  "Platform",
  "Menu interaction",
];

export function priorities(r: Review) {
  const groups = ["Before quoting", "Before kickoff", "Before launch"];
  return groups.map((name, i) => {
    const unresolved = r.rows.filter(
      (x) => !x.resolved && x.status !== "Confirmed" && x.priority === i + 1,
    );
    const questions = [
      ...new Set(
        unresolved.map(
          (x) => x.question || "Could you clarify “" + x.quote + "”?",
        ),
      ),
    ];
    return { name, questions, count: unresolved.length };
  });
}
export function scenario() {
  const initial =
    "We need a clean 4-page website for our bakery with a menu and a contact form. Budget is $800. We need it quickly.";
  const reply =
    "Launch by 12 January 2027. We will provide copy and photos. The menu is view-only. Please also add checkout and a chatbot.";
  return revise(
    create(
      review([initial], "Website", "Bakery · Scope change demo"),
      "Website",
    ),
    review([initial, reply], "Website", "Bakery · Scope change demo"),
    "Original request",
  );
}
export function changes(before: Review, after: Review) {
  const a = before.rows.filter((r) => !r.resolved),
    b = after.rows.filter((r) => !r.resolved);
  const diff = (x: Finding[], y: Finding[]) => [
    ...new Set(
      x
        .filter(
          (r) => !y.some((q) => key(q) === key(r) && q.status === r.status),
        )
        .map(label),
    ),
  ];
  const facts = (x: Finding[]) => x.filter((r) => r.status === "Confirmed");
  const open = (x: Finding[]) => x.filter((r) => r.status !== "Confirmed");
  return {
    confirmed: diff(facts(b), facts(a)),
    removed: diff(facts(a), facts(b)),
    cleared: diff(open(a), open(b)),
    pending: diff(open(b), open(a)),
    fields: [
      ...new Set([...Object.keys(before.fields), ...Object.keys(after.fields)]),
    ].filter((k) => before.fields[k] !== after.fields[k]),
  };
}
export function report(p: Project) {
  const { review: r, versions } = p;
  const approved = [...versions].reverse().find((v) => v.approval);
  const base = approved || versions[0];
  const rows = r.rows.filter((x) => !x.resolved);
  const additions =
    base && !p.approval
      ? rows.filter(
          (x) =>
            x.status === "Confirmed" &&
            scope.includes(x.label) &&
            base.review.messages.join("\n\n") !== r.messages.join("\n\n") &&
            !(
              x.label === "Menu interaction" &&
              /view[- ]only|static/i.test(x.quote)
            ) &&
            !base.review.rows.some((b) => key(x) === key(b)),
        )
      : [];
  const sources = [
    ...new Map(
      additions.map((x) => {
        const n = r.messages.join("\n\n").slice(0, x.a);
        let start = 0,
          source = 0;
        for (let i = 0; i < r.messages.length; i++) {
          if (x.a < start + r.messages[i].length) {
            source = i;
            break;
          }
          start += r.messages[i].length + 2;
        }
        const prefix =
          n
            .slice(start)
            .split(/[.!?;\n]/)
            .pop() || "";
        const suffix = r.messages[source]
          .slice(x.b - start)
          .split(/[.!?;\n]/)[0];
        return [
          label(x),
          {
            label: label(x),
            quote: x.quote,
            message: (prefix + x.quote + suffix).trim(),
            source: source ? "Reply " + source : "Request",
          },
        ] as const;
      }),
    ).values(),
  ];
  const conflicts: { label: string; quotes: string[]; question: string }[] = [];
  for (const k of [
    "Budget",
    "Timeline",
    "Page count",
    "Feature",
    "Deliverable",
    "Platform",
  ]) {
    const group = rows.filter(
      (x) =>
        x.quote &&
        (k === "Page count"
          ? /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]pages?\b/i.test(
              x.quote,
            )
          : x.label === k),
    );
    const groups = ["Feature", "Deliverable", "Platform"].includes(k)
      ? [...new Set(group.map((x) => norm(x.quote)))].map((q) =>
          group.filter((x) => norm(x.quote) === q),
        )
      : [group];
    for (const matches of groups) {
      if (matches.length < 2 || !matches.some((x) => x.status === "Unclear"))
        continue;
      if (
        k === "Page count" &&
        !matches.some((x) => x.question.includes("page count"))
      )
        continue;
      const raw = r.messages.join("\n\n");
      const quotes = matches.map((x) => {
        const prefix =
          raw
            .slice(Math.max(0, x.a - 45), x.a)
            // Drop a word that the 45-character window cut in half.
            .replace(x.a > 45 && /\S/.test(raw[x.a - 46]) ? /^\S+/ : /^/, "")
            .split(/[.!?;\n]/)
            .pop() || "";
        return prefix.trimStart() + x.quote;
      });
      conflicts.push({
        label: k,
        quotes: [...new Set(quotes)],
        question:
          matches.find((x) => x.question)?.question ||
          "Which requirement applies?",
      });
    }
  }
  const risks: {
    label: string;
    impact: string;
    question: string;
    rank: number;
  }[] = [];
  const actions: Record<string, string> = {
    Budget: "The estimate may exceed the client’s spending limit.",
    "Price range": "A vague price target makes estimating unreliable.",
    Timeline: "Scheduling and staffing depend on a delivery date.",
    "Target date": "A relative deadline can lead to a missed launch.",
    "Content owner": "Work could stall while the team waits for assets.",
    "Written content": "Missing copy can delay layout and review.",
    Acceptance: "Unclear handoff criteria can lead to extra revision rounds.",
    "Form destination": "Submissions may be lost without a routing decision.",
    "Menu interaction": "Online ordering would change the build effort.",
    "Design direction":
      "A subjective style request can lead to extra design rounds.",
    Hosting: "Deployment may stall without access.",
  };
  for (const item of rows
    .filter((x) => x.status !== "Confirmed")
    .sort((a, b) => a.priority - b.priority)) {
    if (!risks.some((z) => z.label === item.label))
      risks.push({
        label: item.label,
        impact:
          actions[item.label] ||
          "This decision may change the agreed work or delivery effort.",
        question: item.question || "Confirm the requested scope.",
        rank: item.priority,
      });
  }
  return {
    additions: [...new Set(additions.map(label))],
    sources,
    conflicts,
    risks,
    baseline: approved ? "last approved version" : "first saved version",
  };
}
