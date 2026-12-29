// The money and hand-over side of a project: what is due, invoices, reminders,
// real earnings, delivery sign-off, comparing quotes and the dashboard.
import { amount } from "./analyze.js";
import { create, nameOf, review, type Book, type Project } from "./projects.js";
import {
  agreed,
  approvedQuote,
  extraTotal,
  priced,
  rupees,
  stages,
  totals,
  work,
} from "./quote.js";

/** The seven tools, in the order they are shown. */
export const kit = [
  ["Invoice", "Turn the approved price into a PDF bill", "freelancer"],
  ["Is it worth it?", "See what you really earn per hour", "freelancer"],
  ["Payment reminder", "Polite, firm or final, ready to send", "freelancer"],
  ["Delivery sign-off", "The client ticks off each item", "freelancer"],
  ["Brief builder", "Answer a few questions, get a clear brief", "owner"],
  ["Compare quotes", "See what each quote leaves out", "owner"],
  ["Business dashboard", "Money owed and dates, in one place", "owner"],
] as const;

/* Days are plain "YYYY-MM-DD" text, so time zones never move them. */
const two = (n: number) => String(n).padStart(2, "0");
export const day = (d = new Date()) =>
  `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const at = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
};
export const between = (from: string, to: string) =>
  Math.round((at(to) - at(from)) / 864e5);
export const after = (v: string, days: number) =>
  new Date(at(v) + days * 864e5).toISOString().slice(0, 10);
export const nice = (v: string) =>
  new Date(at(v)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
/** A date the client wrote, or "" for "two weeks" and other loose wording. */
export function dateIn(quote: string, written: string) {
  const q = quote.toLowerCase();
  let y = 0,
    m = 0,
    d = 0;
  const iso = q.match(/\b(\d{4})-(\d\d?)-(\d\d?)\b/),
    plain = q.match(/\b(\d\d?)[/.-](\d\d?)[/.-](\d{4}|\d\d)\b/),
    word = q.match(
      /\b(\d\d?)(?:st|nd|rd|th)?(?: of)? (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,? (\d{4}))?|\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* (\d\d?)(?:st|nd|rd|th)?\b(?:,? (\d{4}))?/,
    );
  if (iso) [y, m, d] = iso.slice(1).map(Number);
  else if (plain) [d, m, y] = plain.slice(1).map(Number);
  else if (word) {
    d = +(word[1] || word[5]);
    m = months.indexOf(word[2] || word[4]) + 1;
    y = +(word[3] || word[6] || 0);
  }
  if (y && y < 100) y += 2000;
  if (!d || !m || m > 12 || d > 31) return "";
  // Without a year, it is the next time that date comes round.
  const make = (year: number) => `${year}-${two(m)}-${two(d)}`;
  if (!y) {
    y = +written.slice(0, 4);
    if (make(y) < written) y++;
  }
  const out = make(y);
  return new Date(at(out)).toISOString().slice(0, 10) === out ? out : "";
}

export type Due = {
  name: string;
  amount: number;
  paid?: { name: string; amount: number; at: string };
  day?: string;
};
/** Every agreed payment: the stages of the quote, then approved changes. */
export function dues(p: Project): Due[] {
  const q = approvedQuote(p);
  const list: { name: string; amount: number }[] = priced(q)
    ? stages(q).map((s) => ({ name: s.name, amount: s.amount }))
    : [];
  for (const x of p.extras || []) {
    if (!x.decision?.ok) continue;
    let name = "Change: " + x.text;
    for (let n = 2; list.some((v) => v.name === name); n++)
      name = `Change: ${x.text} (${n})`;
    list.push({ name, amount: extraTotal(x) });
  }
  return list.map((v) => ({
    ...v,
    paid: p.paid?.find((x) => x.name === v.name),
    day: p.due?.[v.name],
  }));
}

/* Real earnings */
export type Effort = {
  hours: number;
  extra: number;
  costs: number;
  tax: number;
  target: number;
};
export function worth(price: number, e: Effort) {
  const hours = e.hours + e.extra;
  const profit = price - e.costs;
  const keep = profit - (Math.max(0, profit) * e.tax) / 100;
  return {
    hours,
    keep,
    perHour: hours ? keep / hours : 0,
    /** The price that reaches the target, rounded up to ₹100. */
    needed:
      e.target && hours
        ? Math.ceil(
            (e.costs + (e.target * hours) / (1 - e.tax / 100)) / 100 - 1e-9,
          ) * 100
        : 0,
  };
}

/* Late payment reminders */
export const tonesOf = ["Friendly", "Firm", "Final"] as const;
export type Push = (typeof tonesOf)[number];
export const pushFor = (late: number): Push =>
  late > 14 ? "Final" : late > 3 ? "Firm" : "Friendly";
export function reminder(
  p: Project,
  due: Due,
  push: Push,
  hinglish: boolean,
  today = day(),
) {
  const title = nameOf(p.review),
    sum = rupees(due.amount),
    late = due.day ? between(due.day, today) : 0,
    what = due.name.replace(/^Change: /, ""),
    upi = approvedQuote(p)?.upi,
    by = nice(after(today, 3)),
    when = due.day && nice(due.day);
  const days = hinglish ? `${late} din` : `${late} day${late === 1 ? "" : "s"}`;
  const text = hinglish
    ? {
        Friendly: `Namaste! ${title} ka payment "${what}", ${sum}, ${when ? `${when} ko due ${late > 0 ? "tha" : "hai"}` : "abhi baaki hai"}. Jab time mile, please bhej dijiye. Thank you!`,
        Firm: `Namaste. ${title} ka payment "${what}", ${sum}, ${late > 0 ? `ab ${days} late hai` : "abhi baaki hai"}. Please ${by} tak bhej dijiye, ya bataiye ki kab tak ho jayega.`,
        Final: `Namaste. ${title} ka payment "${what}", ${sum}, ${late > 0 ? `${days} late hai` : "abhi tak nahi aaya"}. Please ${by} tak bhej dijiye. Payment aane tak project ka kaam ruka rahega.`,
      }[push]
    : {
        Friendly: `Hi! A quick reminder that the payment "${what}" of ${sum} for ${title} ${when ? `${late > 0 ? "was" : "is"} due on ${when}` : "is still open"}. Please send it when you get a moment. Thank you!`,
        Firm: `Hello. The payment "${what}" of ${sum} for ${title} is ${late > 0 ? `now ${days} late` : "still open"}. Please send it by ${by}, or tell me when I can expect it.`,
        Final: `Hello. The payment "${what}" of ${sum} for ${title} is ${late > 0 ? days + " late" : "still unpaid"}. Please send it by ${by}. Work on the project is paused until it arrives.`,
      }[push];
  return text + (upi ? `\n\nUPI: ${upi}` : "");
}

/* Delivery sign-off */
export type Signoff = {
  id: string;
  items: string[];
  doc: string;
  sent: string;
  decision?: {
    ok: boolean;
    name: string;
    at: string;
    receipt: string;
    missing?: string[];
  };
};
/** What was promised: the priced work, then approved changes. */
export function promised(p: Project) {
  const q = approvedQuote(p);
  return [
    ...new Set([
      ...(priced(q) ? q.items.map((x) => x.text.trim()) : work(p.review.rows)),
      ...(p.extras || []).filter((x) => x.decision?.ok).map((x) => x.text),
    ]),
  ].slice(0, 40);
}
export const deliveryText = (title: string, items: string[]) =>
  `Delivery sign-off for ${title}\n\nDelivered:\n` +
  items.map((x) => "- " + x).join("\n");

/* Invoices */
export type Party = { name: string; address: string; gstin: string };
export type Invoice = {
  id: string;
  no: string;
  day: string;
  due: string;
  /** "all", a payment stage, or "change:" and the id of an approved change. */
  part: string;
  title: string;
  lines: { text: string; amount: number }[];
  gst: number;
  tax: number;
  total: number;
  /** The client is in another state, so IGST applies. */
  across: boolean;
  state: string;
  sac: string;
  from: Party;
  to: Party;
  upi: string;
};
export const okGstin = (v: string) =>
  /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/.test(v);
/** GST allows letters, digits, "-" and "/", up to 16 characters. */
export const okNumber = (v: string) => /^[A-Za-z0-9/-]{1,16}$/.test(v);
export type Part = Pick<Invoice, "part" | "lines" | "gst" | "tax" | "total"> & {
  label: string;
  done: boolean;
};
/** What can be billed. The whole quote and its stages never both. */
export function parts(p: Project): Part[] {
  const q = approvedQuote(p),
    made = new Set(p.invoices?.map((x) => x.part)),
    out: Part[] = [];
  if (priced(q)) {
    const split = stages(q);
    const names = split.map((s) => s.name as string);
    const t = totals(q.items, q.gst);
    const whole = {
      part: "all",
      label: "Whole quote",
      lines: q.items.map((x) => ({ text: x.text.trim(), amount: x.amount })),
      gst: q.gst,
      tax: t.tax,
      total: t.total,
      done: made.has("all") || names.some((n) => made.has(n)),
    };
    const items = q.items.map((x) => x.text.trim()).join(", ");
    if (split.length > 1)
      for (const s of split) {
        const all = Math.round(s.amount * 100),
          net = Math.round((all * 100) / (100 + q.gst));
        out.push({
          part: s.name,
          label: `${s.name} (${s.share}%)`,
          lines: [
            { text: `${s.name}, ${s.share}% of: ${items}`, amount: net / 100 },
          ],
          gst: q.gst,
          tax: (all - net) / 100,
          total: s.amount,
          done: made.has(s.name) || made.has("all"),
        });
      }
    out.push(whole);
  }
  for (const x of p.extras || []) {
    if (!x.decision?.ok) continue;
    const t = totals([{ text: "", amount: x.amount }], x.gst);
    out.push({
      part: "change:" + x.id,
      label: "Change: " + x.text,
      lines: [{ text: x.text, amount: x.amount }],
      gst: x.gst,
      tax: t.tax,
      total: t.total,
      done: made.has("change:" + x.id),
    });
  }
  return out;
}
export const taxRows = (v: Pick<Invoice, "gst" | "tax" | "across">) => {
  if (!v.gst) return [];
  if (v.across) return [[`IGST ${v.gst}%`, v.tax] as const];
  const half = Math.floor(Math.round(v.tax * 100) / 2) / 100;
  return [
    [`CGST ${v.gst / 2}%`, half],
    [`SGST ${v.gst / 2}%`, Math.round((v.tax - half) * 100) / 100],
  ] as [string, number][];
};
/** Your invoices. The made-up sample counts its own, apart from yours. */
const own = (book: Book, sample = false) =>
  book.projects
    .filter((x) => (x.id === sampleId) === sample)
    .flatMap((x) => x.invoices || []);
export function nextNumber(book: Book, sample = false) {
  const used = new Set(own(book, sample).map((x) => x.no));
  let n = used.size + 1;
  while (used.has("INV-" + String(n).padStart(3, "0"))) n++;
  return "INV-" + String(n).padStart(3, "0");
}
export const numberTaken = (book: Book, no: string, sample = false) =>
  own(book, sample).some((v) => v.no === no);
/** Your details, from the last invoice you made. */
export const lastBiller = (book: Book) =>
  own(book).sort((a, b) => (a.day < b.day ? 1 : -1))[0];

/* A brief from the business owner */
export type Wish = {
  business: string;
  what: string;
  must: string;
  not: string;
  budget: number;
  day: string;
  content: string;
  look: string;
  approver: string;
};
const lines = (v: string) =>
  v
    .split(/\n|;/)
    .map((x) =>
      x
        .trim()
        .replace(/^[-•*]\s*/, "")
        .replace(/[.,]+$/, ""),
    )
    .filter(Boolean);
export function wishText(w: Wish) {
  const full = (v: string) =>
    new Date(at(v)).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  const must = lines(w.must),
    not = lines(w.not);
  const a = /^[aeiou]/i.test(w.what) ? "an" : "a";
  return [
    `Hi! I need ${a} ${w.what}${w.business.trim() ? ` for my ${w.business.trim()}` : ""}.`,
    must.length ? "I need:\n" + must.map((x) => "- " + x).join("\n") : "",
    not.length ? not.map((x) => `We do not need ${x}.`).join(" ") : "",
    w.budget ? `Budget is ${rupees(w.budget)}.` : "",
    w.day ? `Launch by ${full(w.day)}.` : "",
    w.content === "me"
      ? "We will provide the text and photos."
      : w.content === "you"
        ? "Please write the text and find the photos."
        : "",
    w.look.trim() ? `We like the look of ${w.look.trim()}.` : "",
    w.approver.trim() ? `Approved by ${w.approver.trim()}.` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

/* Comparing quotes */
export type Offer = { name: string; price: number; days: number; text: string };
/** "yes", "no" when the quote rules it out, or "" when it says nothing. */
export type Said = "yes" | "no" | "";
const small = new Set(
  "with from that this your have page pages section website need want should also able their them they will using for and the".split(
    " ",
  ),
);
const stem = (w: string) => w.replace(/(?:ing|ings|ers|er|s)$/, "");
export function mentions(text: string, need: string | RegExp): Said {
  const words =
    typeof need === "string"
      ? (need.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter(
          (w, _, all) => !small.has(w) || all.length === 1,
        )
      : [];
  const hit = (s: string) =>
    typeof need === "string"
      ? words.length > 0 &&
        words.filter((w) => s.includes(stem(w))).length >=
          Math.ceil(words.length * 0.6)
      : need.test(s);
  // Whole numbers such as 45.5 or "Rs. 500" are not the end of a sentence.
  const found = text
    .toLowerCase()
    .split(/\n|[;!?]|(?<!\brs)\.(?!\d)/)
    .filter(hit);
  if (!found.length) return "";
  return found.every((s) =>
    /\bnot (?:be )?(?:includ|cover|part)|\bexclud|\bexcept|\bwithout\b|\bno (?!later|extra)|\bextra (?:cost|charge)|\bcharged (?:extra|separately)|\bseparate(?:ly)?\b/.test(
      s,
    ),
  )
    ? "no"
    : "yes";
}
export const basics: [string, RegExp][] = [
  ["GST or taxes", /\bgst\b|\btax/],
  ["Rounds of changes", /\brevision|\brounds?\b|\bedits?\b/],
  [
    "Delivery date",
    /\b\d+ (?:day|week|month)|\bdeliver(?:y|ed) (?:by|in|on|within)/,
  ],
  ["Payment stages", /\badvance|\bupfront|\bmilestone|\binstal|\d+ ?%/],
  [
    "Files or source code",
    /\bsource\b|\bhandover|\bhand over|\bownership|\bfiles\b/,
  ],
  ["Help after launch", /\bsupport\b|\bmaintenance|\bwarranty|\bbug fix/],
];
/** The total in a pasted quote, or 0. */
export function priceIn(text: string) {
  const sum = String.raw`(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?\s*(?:k\b|l\b|lakhs?\b|thousand\b)?)`;
  const total = [
    ...text.matchAll(
      new RegExp(
        String.raw`\b(?:grand total|total|price|cost|charge)\b[^\d\n]{0,25}?${sum}`,
        "gi",
      ),
    ),
  ];
  const best =
    total.find((m) => /^grand/i.test(m[0])) ||
    total.filter((m) => /^total/i.test(m[0])).pop() ||
    total[0];
  if (best) return amount(best[1])[0] || 0;
  const loose = [
    ...text.matchAll(
      /(?:₹|\brs\.?|\binr)\s*(\d[\d,]*(?:\.\d+)?\s*(?:k\b|l\b|lakhs?\b|thousand\b)?)/gi,
    ),
  ].flatMap((m) => amount(m[1]));
  return Math.max(0, ...loose);
}

/* Dashboard */
export type Entry = {
  id: string;
  project: string;
  what: string;
  day: string;
  amount?: number;
};
export function overview(book: Book, today = day()) {
  const jobs = book.projects.filter((p) => p.review.messages.length);
  const cents = (n: number) => Math.round(n * 100);
  let deal = 0,
    got = 0,
    owed = 0;
  const late: Entry[] = [],
    soon: Entry[] = [],
    undated: Entry[] = [],
    waiting: Entry[] = [];
  for (const p of jobs) {
    const base = { id: p.id, project: nameOf(p.review) };
    const all = cents(agreed(p)),
      paid = (p.paid || []).reduce((n, x) => n + cents(x.amount), 0);
    deal += all;
    got += paid;
    owed += Math.max(0, all - paid);
    for (const d of dues(p)) {
      if (d.paid) continue;
      const e = { ...base, what: d.name, day: d.day || "", amount: d.amount };
      if (!d.day) undated.push(e);
      else (d.day < today ? late : soon).push(e);
    }
    const done = p.signoffs?.some((s) => s.decision?.ok);
    const written = day(new Date(p.versions[0]?.time ?? p.time));
    if (!done)
      for (const r of p.review.rows) {
        if (r.resolved || r.label !== "Timeline" || r.status !== "Confirmed")
          continue;
        const when = dateIn(r.quote, written);
        if (
          when &&
          !soon.some((x) => x.id === p.id && x.day === when && !x.amount)
        )
          soon.push({
            ...base,
            what: `Client’s date: “${r.quote}”`,
            day: when,
          });
      }
    if (priced(p.quote) && !p.approval)
      waiting.push({
        ...base,
        what: "Quote not approved yet",
        day: "",
        amount: totals(p.quote.items, p.quote.gst).total,
      });
  }
  const order = (a: Entry, b: Entry) => (a.day < b.day ? -1 : 1);
  return {
    jobs: jobs.length,
    deal: deal / 100,
    got: got / 100,
    owed: owed / 100,
    overdue: late.reduce((n, x) => n + cents(x.amount || 0), 0) / 100,
    late: late.sort(order),
    soon: soon.sort(order),
    undated,
    waiting,
  };
}

/** A made-up finished job, so every tool can be tried straight away. */
export const sampleId = "sample-job";
export function sampleJob(today = day()): Project {
  const full = (v: string) =>
    new Date(at(v)).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  const r = review(
    [
      `Hi! I run a gym in Pune. Need an app where members can book classes. Budget is 70k. Launch by ${full(after(today, 21))}.`,
      "Also add a diet plan section.",
    ],
    "General",
    "Pune gym app (sample)",
  );
  const stamp = new Date(at(after(today, -20))).toISOString();
  const who = { ok: true, name: "Sample client", at: stamp, receipt: "" };
  return {
    ...create(r),
    id: sampleId,
    quote: {
      items: [
        { text: "App", amount: 32000 },
        { text: "Class booking for members", amount: 18000 },
      ],
      gst: 18,
      plan: "Half now, half on delivery",
      payee: "Sample Studio",
      upi: "",
    },
    approval: {
      name: "Sample client",
      channel: "Other",
      note: "Made-up sample. This is not a real approval.",
      at: stamp,
    },
    extras: [
      {
        id: "sample-change",
        source: "Feature · “diet plan section”",
        text: "Diet plan section",
        quote: "Also add a diet plan section.",
        amount: 8000,
        days: 4,
        gst: 18,
        sent: stamp,
        decision: who,
      },
    ],
    paid: [{ name: "To start", amount: 29500, at: stamp }],
    due: {
      "On delivery": after(today, -6),
      "Change: Diet plan section": after(today, 9),
    },
    effort: { hours: 60, extra: 14, costs: 6000, tax: 10, target: 750 },
    bill: {
      from: {
        name: "Sample Studio",
        address: "12 Sample Road, Pune 411001",
        gstin: "27ABCDE1234F1Z5",
      },
      to: { name: "Sample Gym", address: "Baner, Pune 411045", gstin: "" },
      state: "Maharashtra",
      sac: "998314",
      across: false,
    },
  };
}
