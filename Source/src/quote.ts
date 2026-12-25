// Prices, milestones and priced change requests. Amounts are whole rupees;
// tax and milestone splits are worked out in paise so they always add up.
import { amount, type Finding } from "./analyze.js";
import { format } from "./model.js";
import type { Project } from "./projects.js";

export type Item = { text: string; amount: number };
export type Plan = keyof typeof plans;
export type Quote = {
  items: Item[];
  gst: number;
  plan: Plan;
  payee: string;
  upi: string;
};
export type Extra = {
  id: string;
  /** Matches the finding it came from, so it is not suggested twice. */
  source: string;
  text: string;
  quote: string;
  amount: number;
  days: number;
  gst: number;
  sent: string;
  decision?: { ok: boolean; name: string; at: string; receipt: string };
};
export const plans = {
  "Half now, half on delivery": [
    ["To start", 50],
    ["On delivery", 50],
  ],
  "Three stages": [
    ["To start", 40],
    ["Midway review", 30],
    ["On delivery", 30],
  ],
  "All on delivery": [["On delivery", 100]],
} as const;
export const taxes = [0, 5, 18];
const paise = (n: number) => Math.round(n * 100);
export function rupees(n: number) {
  return (
    "₹" +
    n.toLocaleString("en-IN", {
      minimumFractionDigits: Number.isInteger(n) ? 0 : 2,
      maximumFractionDigits: 2,
    })
  );
}
export function totals(items: Item[], gst: number) {
  const net = items.reduce((n, x) => n + paise(x.amount), 0);
  const tax = Math.round((net * gst) / 100);
  return { net: net / 100, tax: tax / 100, total: (net + tax) / 100 };
}
export function stages(q: Quote) {
  const whole = paise(totals(q.items, q.gst).total);
  let left = whole;
  return plans[q.plan].map(([name, share], i, all) => {
    const part =
      i === all.length - 1 ? left : Math.floor((whole * share) / 100);
    left -= part;
    return { name, share, amount: part / 100 };
  });
}
/** What is included: confirmed work only, each phrase once. */
export function work(rows: Finding[]) {
  const seen = new Set<string>();
  return rows
    .filter(
      (r) =>
        !r.resolved &&
        r.status === "Confirmed" &&
        r.quote &&
        ["Page scope", "Deliverable", "Feature", "Handoff"].includes(r.label) &&
        !seen.has(r.quote.toLowerCase()) &&
        seen.add(r.quote.toLowerCase()),
    )
    .map((r) => r.quote[0].toUpperCase() + r.quote.slice(1));
}
/** The client's limit in rupees, or 0 when it is missing or in another currency. */
export function budget(rows: Finding[]) {
  const found = rows.filter(
    (r) =>
      !r.resolved &&
      r.label === "Budget" &&
      r.status === "Confirmed" &&
      !/[$€£]|usd|eur|gbp|dollar|bucks/i.test(r.quote),
  );
  return Math.max(0, ...found.flatMap((r) => amount(r.quote)));
}
/** Share an amount across the items in round hundreds. */
export function spread(items: Item[], total: number): Item[] {
  const each = Math.floor(total / items.length / 100) * 100;
  return items.map((x, i) => ({
    ...x,
    amount: i ? each : total - each * (items.length - 1),
  }));
}
export const okUpi = (v: string) =>
  /^[a-z0-9._-]{2,64}@[a-z][a-z0-9.-]{1,32}$/i.test(v);
export const priced = (q?: Quote): q is Quote =>
  !!q?.items.length &&
  q.items.every((x) => x.text.trim() && x.amount > 0) &&
  (!q.upi || okUpi(q.upi));
export function quoteText(q: Quote) {
  const t = totals(q.items, q.gst);
  return [
    "Quote",
    q.items.map((x) => x.text.trim() + ": " + rupees(x.amount)).join("\n"),
    (q.gst ? `GST ${q.gst}%: ${rupees(t.tax)}\n` : "") +
      "Total: " +
      rupees(t.total),
    "Payments\n" +
      stages(q)
        .map((s) => `${s.name} (${s.share}%): ${rupees(s.amount)}`)
        .join("\n"),
  ].join("\n\n");
}
/** The exact wording a client approves: the brief, plus prices when they are complete. */
export function paper(p: Project) {
  const brief = format(p.review, "Concise chat", "Draft brief");
  return priced(p.quote) ? brief + "\n\n" + quoteText(p.quote) : brief;
}
export const extraTotal = (x: Pick<Extra, "amount" | "gst">) =>
  totals([{ text: "", amount: x.amount }], x.gst).total;
export function extraText(
  title: string,
  x: Pick<Extra, "text" | "quote" | "amount" | "gst" | "days">,
) {
  return [
    "Change request for " + title,
    x.text.trim(),
    x.quote && "You asked: “" + x.quote.trim() + "”",
    "Price: " +
      rupees(x.amount) +
      (x.gst ? ` + GST ${x.gst}% = ${rupees(extraTotal(x))}` : ""),
    x.days
      ? `Delivery moves by ${x.days} day${x.days > 1 ? "s" : ""}.`
      : "The delivery date does not change.",
  ]
    .filter(Boolean)
    .join("\n\n");
}
/** The quote the client last approved, even if a newer draft exists. */
export const approvedQuote = (p: Project) =>
  p.approval
    ? p.quote
    : [...p.versions].reverse().find((v) => v.approval)?.quote;
export function agreed(p: Project) {
  const q = approvedQuote(p);
  const base = priced(q) ? totals(q.items, q.gst).total : 0;
  const more = (p.extras || [])
    .filter((x) => x.decision?.ok)
    .reduce((n, x) => n + paise(extraTotal(x)), 0);
  return (paise(base) + more) / 100;
}
/** Opens the client's own UPI app with the amount filled in. */
export function upiLink(q: Quote, sum: number, note: string) {
  const part = (k: string, v: string) => k + "=" + encodeURIComponent(v);
  return (
    "upi://pay?" +
    [
      part("pa", q.upi),
      part("pn", q.payee.trim() || "Freelancer"),
      part("am", sum.toFixed(2)),
      part("cu", "INR"),
      part("tn", note.replace(/[^\p{L}\p{N} .,-]/gu, "").slice(0, 50)),
    ].join("&")
  );
}
