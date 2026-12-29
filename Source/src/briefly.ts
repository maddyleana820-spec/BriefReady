// What Briefly, the built-in assistant, knows about BriefReady itself.
// Questions about a client's project go on to answer() in helper.ts.
import { answer, type Reply } from "./helper.js";
import { parseChat } from "./transfer.js";
import { nameOf, score, type Project } from "./projects.js";

/** A button under a reply that opens one of the website's tools. */
export type Step = { label: string; action: string; text?: string };
export type Said = Reply & { steps?: Step[] };
const has = (p: Project) => p.review.messages.some((m) => m.trim());
const review: Step = { label: "New review", action: "New review" };

export const firsts = [
  "What can you do?",
  "How do I price a project?",
  "How do clients approve?",
  "Is my data private?",
];
/** The first thing Briefly says. */
export function hello(p: Project): string {
  if (!has(p))
    return "Hi, I’m Briefly. Paste your client’s message here and I’ll help you turn it into a brief. You can also ask me how anything works.";
  const s = score(p.review),
    open = p.review.questions.filter((x) => x.checked && x.text.trim()).length;
  return (
    `Hi, I’m Briefly. In ${nameOf(p.review)}, ${s.done} of ${s.total} details are confirmed` +
    (open
      ? ` and ${open} ${open === 1 ? "question is" : "questions are"} open.`
      : ".") +
    " What do you want to know?"
  );
}
/** A pasted client message, not a question for Briefly. */
export const pasted = (text: string) =>
  parseChat(text).length > 1 ||
  (text.trim().length >= 70 &&
    /\b(need|want|looking for|require|budget|chahiye|chaiye|banwana|banana|website|app|logo|design)\b/i.test(
      text,
    ) &&
    !/^\s*(?:how|what|why|when|where|which|who|is|are|can|could|do|does|did|should|will|write|draft|tell|explain|help|summar\w*|kya|kaise)\b/i.test(
      text,
    ));

const topics: [RegExp, string, Step?][] = [
  [
    /\b(invoices?|bill(?:ing)?|gstin)\b/,
    "Open Invoice. It uses the price your client approved, so you only add names, addresses and a GSTIN if you charge GST. Then you download a PDF.",
    { label: "Open Invoice", action: "Invoice" },
  ],
  [
    /\b(late payments?|remind\w*|not paid|unpaid|overdue|chase)\b/,
    "Open Payment reminder. Set the due date and pick a friendly, firm or final message in English or Hinglish. You send it yourself.",
    { label: "Open Payment reminder", action: "Payment reminder" },
  ],
  [
    /\b(worth|per hour|hourly|profit|earn(?:ings?)?)\b/,
    "Open Is it worth it? Enter your hours and costs, and it shows what you really earn per hour.",
    { label: "Open Is it worth it?", action: "Is it worth it?" },
  ],
  [
    /\b(sign(?:ed)?[- ]?off|hand ?over|finished work)\b/,
    "Open Delivery sign-off. The client ticks each finished item, or says what is missing.",
    { label: "Open Delivery sign-off", action: "Delivery sign-off" },
  ],
  [
    /\b(compare (?:the )?quotes?|(?:two|three|which|best|cheapest) quotes?)\b/,
    "Open Compare quotes and paste what each freelancer sent. It shows what each one leaves out.",
    { label: "Open Compare quotes", action: "Compare quotes" },
  ],
  [
    /\b(hire|hiring|brief builder|business owner)\b/,
    "Open Brief builder. Answer a few questions and it writes a brief you can send to any freelancer.",
    { label: "Open Brief builder", action: "Brief builder" },
  ],
  [
    /\b(dashboard|owed|owes? me)\b/,
    "Open Business dashboard. It shows the money agreed, received and late, and the dates coming up in all your projects.",
    { label: "Open Business dashboard", action: "Business dashboard" },
  ],
  [
    /\b(gmail|inbox)\b/,
    "In New review, choose Import from Gmail, connect your account and pick the client’s email. If you do not see that button, Gmail is not set up on this site yet. You can paste the email instead.",
    review,
  ],
  [
    /\b(whatsapp|chat file|export(?:ed)? chat)\b/,
    "In WhatsApp, open the chat and choose Export chat, Without media. Then open New review and choose Import WhatsApp chat. You can also paste the chat.",
    review,
  ],
  [
    /\b(claude|chatgpt|mcp|other ai|ai apps?)\b/,
    "You do not need another AI app here. If you use Claude or another one, it can run BriefReady’s checks through a web address.",
    { label: "Show the address", action: "Use in AI apps" },
  ],
  [
    /\b(upi|paid|payments?|advance)\b/,
    "Add your UPI ID in Quote. After approval the client sees a code to scan. You then mark each payment as received. BriefReady never handles the money.",
    { label: "Open Quote", action: "Quote" },
  ],
  [
    /\b(price|pricing|quote|gst|charge)\b/,
    "Open Quote. Give each piece of confirmed work a price, or split the client’s budget across them. Add GST if you charge it. The client approves the price together with the wording.",
    { label: "Open Quote", action: "Quote" },
  ],
  [
    /\b(approv\w*|share|link|sign|receipt|clients?)\b/,
    "Open Client approval and create a private link. Your client needs no account. They answer the open questions, read the brief and approve it. You both keep a receipt that shows if the wording changes later.",
    { label: "Open Client approval", action: "Client approval" },
  ],
  [
    /\b(extra|creep|scope|changes?|compare|version)\b/,
    "When the client writes again, choose Add client reply. Compare versions shows what they added, so you can price it before you agree.",
    { label: "Compare versions", action: "Compare versions" },
  ],
  [
    /\b(accura\w*|trust|reliable|correct|mistakes?)\b/,
    "I use fixed rules and quote your client’s exact words, but I can miss things. Read the brief before you send it.",
    { label: "See the test results", action: "How accurate it is" },
  ],
  [
    /\b(motion|animations?)\b/,
    "Use the pause button in the top bar. On a phone it is at the top of the menu.",
  ],
  [
    /\b(start|begin|use|work|works|review|brief)\b/,
    "Paste your client’s message here or in New review. I mark what is confirmed, what is unclear and what to ask. Then add a price and send the client a link to approve.",
    review,
  ],
];
const intro =
  "I can read a client’s message, tell you what is missing, spot extra work, check the budget and dates, and write a reply to send. I can also show you how to price a project, get it approved and record payments.";

/** Answers about the website, or undefined when it is not one. */
export function guide(question: string, p: Project): Said | undefined {
  const q = question.toLowerCase().trim();
  const steps = has(p) ? undefined : [review];
  if (
    /^(hi+|hey+|hello|namaste|yo|good (?:morning|evening|afternoon))\b[^a-z]*(?:briefly)?[^a-z]*$/.test(
      q,
    )
  )
    return { answer: hello(p), quotes: [], steps };
  if (/^(thanks?|thank you|thx|shukriya|dhanyavaad)\b/.test(q))
    return { answer: "Happy to help.", quotes: [] };
  if (
    /^help\W*$|who are you|what (?:can|do) you do|how can you help|what is (?:this|briefready|briefly)|kya kar sakte/.test(
      q,
    )
  )
    return { answer: intro, quotes: [], steps };
  if (/\b(privacy|private|my data|safe|secure)\b/.test(q))
    return {
      answer:
        "Projects stay in this browser unless you sign in or create a client link. If the AI box below is ticked, your question and the open project’s messages go to the AI company named beside it. That note says what the company may do with them. Untick it and my answers are worked out in your browser.",
      quotes: [],
    };
  // "How do I…" is about the website. Without a project, so is everything else.
  if (
    has(p) &&
    !/\bhow (?:do|can|to|does|should|accurate)\b|\bwhere\b|\bkaise\b|\b(?:gmail|mcp|upi|invoices?|overdue|late payments?|worth it|sign[- ]?off|compare quotes?|dashboard)\b/.test(
      q,
    )
  )
    return;
  const hit = topics.find(([words]) => words.test(q));
  if (!hit) return;
  const [, text, step] = hit;
  // Price and approval need a client message to work on first.
  const early =
    !has(p) &&
    step &&
    ["Quote", "Client approval", "Compare versions"].includes(step.action);
  return {
    answer: text + (early ? " Start with your client’s message." : ""),
    quotes: [],
    steps: step && [early ? review : step],
  };
}
export function reply(question: string, p: Project): Said {
  if (pasted(question))
    return {
      answer:
        "This looks like a client’s message. I can turn it into a brief and show you what is missing.",
      quotes: [],
      steps: [
        { label: "Review this message", action: "New review", text: question },
      ],
    };
  const about = guide(question, p);
  if (about) return about;
  if (!has(p))
    return {
      answer:
        "I can’t answer that one. Open a project to ask about it, paste a new client message, or ask me about pricing, approval, payments or importing chats.",
      quotes: [],
      steps: [review],
    };
  const r: Said = answer(question, p);
  if (/^Ask the client:/.test(r.answer))
    r.steps = [{ label: "Send as a client link", action: "Client approval" }];
  else if (/Price extra work under Quote/.test(r.answer))
    r.steps = [{ label: "Open Quote", action: "Quote" }];
  return r;
}
