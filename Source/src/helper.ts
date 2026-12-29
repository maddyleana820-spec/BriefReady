// The built-in assistant: answers questions about one project from the same
// rules as the review. It needs no network and quotes the client's own words.
import { shown, type Finding } from "./analyze.js";
import { build } from "./model.js";
import { nameOf, report, score, type Project } from "./projects.js";
import { agreed, budget, priced, rupees, totals, work } from "./quote.js";

export type Hint = {
  quote: string;
  label: string;
  clear: boolean;
  question: string;
};
export type Doubt = { quote: string; reason: string };
export type Reply = {
  answer: string;
  quotes: string[];
  hints?: Hint[];
  /** Confirmed items the AI thinks the client did not ask for. */
  doubts?: Doubt[];
};
const filler =
  /^(?:\s+|(?:i|we|you|also|please|want|need|would|like|to|have|a|an|the|and|bhai|mujhe|hume|humein)\b)*/i;
const live = (p: Project) => p.review.rows.filter((r) => !r.resolved);
const small =
  /^(?:hi+|hello|hey|namaste|dear|thanks?|thank you|looks? good|great|ok(?:ay)?|perfect|please|regards|best|sure|yes|no|cool|nice|good (?:morning|evening|afternoon))\b/i;

/** Parts of the client's text that no finding covers. */
export function uncovered(p: Project): Hint[] {
  const raw = p.review.messages.join("\n\n");
  // Words the client or freelancer has settled were dealt with, so they are not missed ones.
  const rows = p.review.rows.filter(
    (r) => r.a >= 0 && (!r.resolved || r.out !== undefined),
  );
  const out: Hint[] = [];
  for (const m of raw.matchAll(/[^.!?;,\n।]+/g)) {
    let at = m.index;
    for (const part of m[0].split(/(\s+(?:and|aur|but|also)\s+)/i)) {
      // "I also want a diet plan" is about the diet plan.
      const lead = part.match(filler)![0].length;
      const a = at + lead;
      const quote = part.slice(lead).trim();
      at += part.length;
      if (
        quote.split(/\s+/).length < 2 ||
        quote.length > 160 ||
        small.test(quote) ||
        rows.some((r) => a < r.b && a + quote.length > r.a) ||
        out.some((x) => x.quote === quote)
      )
        continue;
      out.push({ quote, label: "Feature", clear: true, question: "" });
    }
  }
  return out.slice(0, 6);
}
/** Add a detail the rules missed. Its words must be in the client's text. */
export function addFinding(p: Project, hint: Hint) {
  const raw = p.review.messages.join("\n\n");
  const rows = p.review.rows;
  let a = raw.indexOf(hint.quote);
  const taken = () =>
    rows.some(
      (r) => !r.resolved && r.a >= 0 && a < r.b && a + hint.quote.length > r.a,
    );
  while (a >= 0 && taken()) a = raw.indexOf(hint.quote, a + 1);
  if (a < 0 || !hint.quote.trim()) return;
  const row: Finding = {
    label: hint.label,
    status: hint.clear ? "Confirmed" : "Unclear",
    question: hint.question || "Could you clarify “" + hint.quote + "”?",
    priority: 1,
    added: true,
    a,
    b: a + hint.quote.length,
    quote: hint.quote,
  };
  // Asking for one more thing answers "what should it do?".
  const kept = rows.filter(
    (r) =>
      !(
        hint.clear &&
        hint.label === "Feature" &&
        r.status === "Missing" &&
        r.label === "Functionality"
      ),
  );
  const next = build(p.review.messages, [...kept, row]);
  next.title = p.review.title;
  return next;
}
/** What the rules know, as plain text for the AI to read. */
export function facts(p: Project) {
  const s = score(p.review),
    info = report(p);
  return [
    "Project: " + nameOf(p.review) + " (" + p.preset + ")",
    `Readiness: ${s.done} of ${s.total} findings confirmed`,
    p.approval
      ? "Approved by " + p.approval.name + " at " + p.approval.at
      : "Not approved in its current wording",
    "Findings:",
    ...live(p).map(
      (r) =>
        `- ${shown(r.status)}: ${r.label}${r.quote ? " “" + r.quote + "”" : ""}${r.status === "Confirmed" ? "" : ". Ask: " + r.question}`,
    ),
    info.sources.length ? "Work added after the baseline:" : "",
    ...info.sources.map((x) => "- " + x.quote),
    priced(p.quote)
      ? "Quote total: " + rupees(totals(p.quote.items, p.quote.gst).total)
      : "No quote yet",
    ...(p.extras || []).map(
      (x) =>
        `- Paid change: ${x.text}, ${rupees(x.amount)}, ${x.decision ? (x.decision.ok ? "approved" : "declined") : "waiting"}`,
    ),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 19000);
}
const list = (items: string[]) => items.map((x) => "• " + x).join("\n");
export const starters = [
  "What should I ask next?",
  "What did the rules miss?",
  "Is anything extra work?",
  "Write a reply to the client",
];
export function answer(question: string, p: Project): Reply {
  const q = question.toLowerCase();
  const rows = live(p),
    info = report(p),
    s = score(p.review);
  const asks = p.review.questions
    .filter((x) => x.checked && x.text.trim())
    .sort((a, b) => a.p - b.p)
    .map((x) => x.text);
  const pickRows = (...names: string[]) =>
    rows.filter((r) => names.includes(r.label));
  const about = (found: Finding[], name: string): Reply => {
    const said = found.filter((r) => r.quote);
    return {
      answer: said.length
        ? said
            .map(
              (r) =>
                `${r.label} is ${r.status.toLowerCase()}.` +
                (r.status === "Confirmed" ? "" : " Ask: " + r.question),
            )
            .join("\n")
        : `The client has not stated ${name}.` +
          (found[0]?.question ? " Ask: " + found[0].question : ""),
      quotes: said.map((r) => r.quote),
    };
  };
  if (!p.review.messages.some((m) => m.trim()))
    return {
      answer: "Paste a client message first. Then I can answer about it.",
      quotes: [],
    };
  if (
    /\b(miss(?:ed)?|overlook|catch|not (?:found|covered))\b/.test(q) &&
    !/missing/.test(q)
  ) {
    const hints = uncovered(p);
    return {
      answer: hints.length
        ? "No finding covers these words. Add the ones that are real work."
        : "Every part of the client’s text is covered by a finding.",
      quotes: [],
      hints,
    };
  }
  if (/\b(write|draft|reply|message|email|whatsapp|send)\b/.test(q))
    return {
      answer: asks.length
        ? "Hi! Thanks for the details. Before I confirm the scope and price, could you answer these?\n" +
          asks
            .slice(0, 5)
            .map((x, i) => i + 1 + ". " + x)
            .join("\n") +
          "\nOnce I have these, I’ll send the final brief for your approval."
        : "Hi! Thanks for the details. I have everything I need. I’ll send the final brief for your approval.",
      quotes: [],
    };
  if (/\b(extra|creep|added|addition|change[sd]?|scope)\b/.test(q)) {
    const waiting = (p.extras || []).filter((x) => !x.decision).length;
    return {
      answer: info.sources.length
        ? `The client added ${info.sources.length === 1 ? "this" : "these"} after the ${info.baseline}. Price extra work under Quote before you agree.` +
          (waiting
            ? ` ${waiting} priced change is waiting for the client.`
            : "")
        : "No extra work found since the first version or approval.",
      quotes: info.sources.map((x) => x.quote),
    };
  }
  if (
    /\b(budget|price|cost|quote|pay|paisa|kitna|kitne|charge|money)\b/.test(q)
  ) {
    const base = about(pickRows("Budget", "Price range"), "a budget");
    const limit = budget(p.review.rows);
    if (priced(p.quote)) {
      const total = totals(p.quote.items, p.quote.gst).total;
      base.answer += `\nYour quote is ${rupees(total)}${limit && total > limit ? ", " + rupees(total - limit) + " over the client’s budget" : ""}.`;
    }
    if (agreed(p)) base.answer += `\nAgreed so far: ${rupees(agreed(p))}.`;
    return base;
  }
  if (/\b(deadline|date|when|launch|timeline|kab|time)\b/.test(q))
    return about(pickRows("Timeline", "Target date"), "a date");
  if (/\b(risk|conflict|contradict|problem|worry)/.test(q))
    return {
      answer:
        info.conflicts.length || info.risks.length
          ? [
              ...info.conflicts.map(
                (x) => x.label + ": " + x.quotes.join(" / "),
              ),
              ...info.risks.slice(0, 4).map((x) => x.label + ": " + x.impact),
            ]
              .map((x) => "• " + x)
              .join("\n")
          : "No unresolved risks found.",
      quotes: [],
    };
  if (/\b(ask|missing|open|next|unclear|question)\b/.test(q))
    return {
      answer: asks.length
        ? "Ask the client:\n" + list(asks.slice(0, 5))
        : "Nothing is open. Check the draft, then ask for approval.",
      quotes: [],
    };
  if (/\b(ready|readiness|score|percent|status|approved?)\b/.test(q))
    return {
      answer:
        `${s.done} of ${s.total} details are confirmed (${s.value}%). ` +
        (p.approval
          ? "This version is approved."
          : "This version is not approved yet."),
      quotes: [],
    };
  if (/\b(feature|include|build|deliver|work|page)/.test(q))
    return {
      answer: work(p.review.rows).length
        ? "Confirmed work:\n" + list(work(p.review.rows))
        : "No work is confirmed yet.",
      quotes: [],
    };
  const words = q.match(/[\p{L}\p{N}]{4,}/gu) || [];
  const hits = (
    p.review.messages.join("\n").match(/[^.!?\n।]+[.!?।]?/g) || []
  ).filter((line) => words.some((w) => line.toLowerCase().includes(w)));
  return hits.length
    ? {
        answer: "The client wrote:",
        quotes: hits.slice(0, 3).map((x) => x.trim()),
      }
    : {
        answer:
          "I could not find that in the client’s messages. Ask about the budget, dates, features, risks, extra work or what is missing.",
        quotes: [],
      };
}
