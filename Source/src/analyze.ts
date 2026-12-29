import { decide } from "./decide.js";
export const statuses = ["Confirmed", "Unclear", "Missing"] as const;
export type Status = (typeof statuses)[number];
/** The word on screen. The rules cannot know a detail is missing, only that they did not find it. */
export const shown = (s: string) => (s === "Missing" ? "Not found" : s);
export type Finding = {
  label: string;
  key?: string;
  status: Status;
  question: string;
  priority: number;
  resolved?: boolean;
  /** Not wanted, by the freelancer's mark or a client's clear no. Kept, but out of the work. */
  out?: boolean;
  /** Suggested by AI, not found by the rules. */
  added?: boolean;
  a: number;
  b: number;
  quote: string;
};
export const samples = {
  "Bakery website":
    "Hi! We need a clean 4-page website for our bakery with a menu and a contact form. We’d like to go live by next month.\n\nWe’ll provide the photos. Can you make it mobile-friendly too?",
  "Quick request": "Build a modern website quickly.",
  "Startup launch":
    "Need a sleek landing page with signup and pricing before our demo day.",
  Portfolio:
    "Can you build me a portfolio to showcase my work? Simple design, affordable price.",
  "Site refresh":
    "Our current site looks outdated. Want something simple and mobile-friendly ASAP.",
};

// Amounts: "$800", "₹20,000", "50k", "2 lakh", "20-30k", "20 hazaar".
const num = String.raw`\d+(?:,\d+)*(?:\.\d+)?`;
const span =
  num + String.raw`(?:\s*(?:-|–|to|se)\s*(?:[$€£₹]\s*|Rs\.?\s*)?${num})?`;
const unit = String.raw`\s*(?:(?:k|l|lakhs?|lacs?|crores?|cr|hazaa?r|hajaa?r|thousand|million)\b|(?:हजार|हज़ार|हज़ार|लाख|करोड़|करोड़)(?![\u0900-\u097F]))`;
const money = String.raw`\s*(?:dollars?|rupees|rupaye|rs|usd|inr|euros?|bucks)\b`;
const people = String.raw`(?!\d|[,.]\d|\s*(?:\+\s*)?(?:users|customers|members|visitors|followers|products|items|students|people|orders|downloads|views|words|photos|images|sq|days?|weeks?|months?|years?|pages?|din|hafte|mahine|%)\b)`;
const lead = String.raw`(?:(?:budget(?:\s+(?:is|of|hai|ka))?:?|under|up to|upto|max(?:imum)?|below|around|about|approx(?:imately)?\.?|roughly|within)\s*)`;
const budgetPattern = new RegExp(
  String.raw`(?<![\w.,])(?:${lead}*(?:(?:[$€£₹]|USD|INR|Rs\.?)\s*${span}(?:${unit})?|${span}${unit}(?:${money})?|${span}${money})|budget(?:\s+(?:is|of|hai|ka|around|about|under|max|approx(?:imately)?|roughly|up to|within))*\s*[:=-]?\s*${span})${people}`,
  "gi",
);
const scale: Record<string, number> = {
  k: 1e3,
  h: 1e3,
  t: 1e3,
  l: 1e5,
  c: 1e7,
  m: 1e6,
  ह: 1e3,
  ल: 1e5,
  क: 1e7,
};
/** Numeric form of a quoted amount, so "2 lakh" equals "₹200,000". */
export function amount(quote: string): number[] {
  const values = [...quote.matchAll(/\d+(?:,\d+)*(?:\.\d+)?/g)].map((m) =>
    Number(m[0].replace(/,/g, "")),
  );
  const suffix = quote.match(
    /\d\s*(k\b|l\b|lakhs?\b|lacs?\b|crores?\b|cr\b|hazaa?r\b|hajaa?r\b|thousand\b|million\b|हजार|हज़ार|हज़ार|लाख|करोड़|करोड़)/i,
  )?.[1][0];
  return values.map((n) => n * (suffix ? scale[suffix.toLowerCase()] : 1));
}

function match(raw: string, replies: number[], kept: number[]) {
  const rows: Finding[] = [];
  function add(label: string, re: RegExp, q = "", priority = 1, key = label) {
    for (const m of raw.matchAll(re)) {
      let a = m.index,
        b = a + m[0].length;
      const taken = () => rows.some((r) => a < r.b && b > r.a);
      // Keep "users can book classes" when "and get reminders" is already cited.
      while (label === "Feature" && taken()) {
        const cut = raw.slice(a, b).toLowerCase().lastIndexOf(" and ");
        if (cut < 0) break;
        b = a + cut;
      }
      if (taken()) continue;
      const quote = raw.slice(a, b);
      const prior = raw
        .slice(Math.max(0, a - 100), a)
        .split(/[.!?;\n]|\b(?:but|instead|then)\b/i)
        .pop()!
        .replace(/\bno (?:rush|hurry|problem|worries|issues?)\b/gi, "");
      const after = raw.slice(b, b + 45);
      const doubt =
        /\b(?:considering|perhaps|not sure|undecided|potential|possible|remove|drop|skip|cancel|maybe|might|possibly|optional|no|not|never|exclude|without|don.t|won.t|could consider|or|unsure|avoid|existing|current|previous|old|former|later|if possible|used to have|(?:site|app|store|version|website) had|shayad|(?:was|were) thinking|thought (?:of|about)|initially|originally)\b/i.test(
          prior,
        ) ||
        /^\s*(?:or\b|is excluded|is unnecessary|is optional|isn.t|is not|later\b|(?:feature |wala |wali )?(?:nahi|nahin|nhi|mat|hata do|hatao)\b)/i.test(
          after,
        ) ||
        // "An app?" is a doubt. "Can you make an app?" is a request.
        (/^\s*\?/.test(after) &&
          !/\b(?:can|could|would|will) (?:you|u|we|i) (?:please |pls )?(?:make|build|design|create|develop|do|get|have|add|send|give)\b/i.test(
            prior,
          ));
      const question =
        q ||
        (doubt
          ? "Could you confirm whether “" + quote + "” is in scope for launch?"
          : "");
      rows.push({
        label,
        key,
        a,
        b,
        quote,
        status: question ? "Unclear" : "Confirmed",
        question,
        priority,
      });
    }
  }
  add(
    "Content owner",
    /\b(?:we|i|you|client|team|they)(?:(?:['’]ll| will| can| shall| to)? (?:provide|send|supply|write|handle|share|create|prepare|deliver|give)(?:s|ing)?) [^.!?;\n]{0,60}?(?:copy|text|assets|photos?|images?|content|logos?|branding|graphics|photography|videos?|hosting|domain)(?:,? (?:and |& )?(?:the )?(?:copy|text|assets|photos?|images?|content|logos?|branding|videos?|hosting|domain))*\b/gi,
  );
  // Hinglish: "photos hum denge", "content main bhej dunga".
  add(
    "Content owner",
    /\b(?:(?:copy|text|photos?|images?|content|logo|videos?|hosting|domain)(?: (?:aur|and) (?:copy|text|photos?|images?|content|logo|videos?|hosting|domain))* (?:hum|ham|main|mai) |(?:hum|ham|main|mai) (?:copy|text|photos?|images?|content|logo|videos?|hosting|domain)(?: (?:aur|and) (?:copy|text|photos?|images?|content|logo|videos?|hosting|domain))* )(?:khud )?(?:de denge|de dunga|de dungi|denge|dunga|dungi|bhej denge|bhej dunga|bhej dungi|bhejenge|provide karenge)\b/gi,
  );
  // Where an app is published. Read first, so these are not taken for an app or shop to build.
  add(
    "Platform",
    /\b(?:(?:google )?play ?stores?|(?:apple |ios )?app ?stores?)(?:(?: ?[,&\/] ?| )(?:(?:and|aur) )?(?:the )?(?:(?:google )?play ?stores?|(?:apple |ios )?app ?stores?))*\b/gi,
  );
  add(
    "Deliverable",
    /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|multi)[ -]pages? )?(?:(?:bakery|business|portfolio|e-?commerce|restaurant|company|online|personal|marketing|responsive|mobile|web|shopify|wordpress) )?(?:web ?site|site|landing page|portfolio|store|shop|application|app|dashboard|brochure|flyer|pitch deck|presentation|brand identity|logo|poster|newsletter|web portal|(?<!customer )portal|blog|redesign|business cards?|brand kit|resume|web apps?|mobile apps?|wireframes?|prototype|video|report|social media posts?)s?\b(?: for (?:our|my|the) (?:bakery|shop|business|company|restaurant|studio|school|startup|brand))?/gi,
  );
  add(
    "Page scope",
    /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single)[ -]pages?|(?:home|about(?: us)?|services|gallery|pricing|contact(?: us)?|faq|products?|blog)(?: page)?)\b(?! form)/gi,
  );
  add(
    "Menu interaction",
    /\b(?:view[- ]only menu|static menu|(?:the )?menu (?:is |will be |should be )?(?:view[- ]only|static)|view[- ]only|customers (?:can|should) order online)\b/gi,
  );
  add(
    "Form destination",
    /\b(?:send |route |forward )?(?:the )?(?:contact form submissions|form submissions|submissions|signups|enquiries|inquiries|leads)(?: should go| go| should be sent| will go| directly)? to (?:our |the )?(?:[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}|crm|spreadsheet|inbox|email|sales team|hubspot)\b/gi,
  );
  add(
    "Feature",
    /\b(?:loyalty program|customer portal|chat support|wishlist|blog section|membership|multi.language|product filters?|newsletter signup|contact form|contact us form|appointment scheduler|product listings?|reservations?|online orders?|live chat|file uploads?|shopping basket|user accounts?|database|product search|push notifications?|API integration|email alerts?|menu|mobile[- ]friendly|responsive(?: design)?|sign[- ]?up(?: form)?|log[- ]?in|registration|authentication|(?:online )?(?:booking|ordering|payments?)(?: system| gateway)?|shopping cart|cart|checkout|search(?: bar)?|filtering|reviews|maps?|chatbot|whatsapp|analytics|seo|cms|admin panel|social links|dark mode|product catalog(?:ue)?|testimonials|image slider|integration|newsletter form|form|stripe|paypal|razorpay|phonepe|paytm|g ?pay|upi|cod|cash on delivery|net ?banking|order tracking|track(?:ing)? (?:their |my |the )?orders?|invoic(?:e|es|ing)|notifications?|reminders?|calendar)\b/gi,
  );
  // What end users do, stopping before a date, price or new clause.
  add(
    "Feature",
    /\b(?:members|customers|users|people|students|visitors|patients|guests|parents|teachers|buyers|sellers|staff|admins?|owners|employees|drivers|doctors) (?:can|could|should|must|will|need to|have to|want to|should be able to|to be able to|to) (?:(?!\bby (?=\d|the |next |end |jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|mon|tue|wed|thu|fri|sat|sun)|\b(?:before|within|budget|under|around|but)\b|[$€£₹]|\d)[^.!?;,\n]){3,80}(?<=\w)/gi,
  );
  add(
    "Feature",
    /\b(?:log|customers|users|members|students|patients) (?:(?!\b(?:budget|tak)\b|\d)[^.!?;,\n]){2,50} (?:kar|de|dekh|le|book) (?:sake|saken|sakein|sakte|paye)\b/gi,
  );
  add(
    "Timeline",
    /\b(?:by |before |on |until |due |within |in )?(?:the )?(?:\d{4}-\d\d?-\d\d?|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|(?:\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?)(?:,? \d{4})?|\d{1,2}(?:st|nd|rd|th)? of (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*(?:,? \d{4})?|(?:\d+(?:\s?-\s?\d+)?|one|two|three|four|five|six|eight|ten) (?:days?|weeks?|months?|din|hafte|hafton|mahine|mahino)(?: (?:mein|me|main|ke andar|tak))?)\b(?! (?:ago|of (?:support|maintenance|experience)))/gi,
  );
  add("Budget", budgetPattern);
  add(
    "Platform",
    /\b(?:WordPress|Wix|Squarespace|Shopify|Webflow|React|Figma|HTML|Android|iOS|Chrome|Safari|WCAG [\d.]+ AA)\b/gi,
  );
  add(
    "Acceptance",
    /\b(?:\d+|one|two|three) (?:rounds? of revisions?|revision(?: rounds?)?|rounds? of edits?)\b|\b(?:done when|complete when|acceptance criteria:|ready when|approved by|signed off by|sign[- ]off by) [^.!?\n]+/gi,
  );
  add(
    "Design direction",
    /\b(?:modern|sleek|clean|minimal(?:ist)?|beautiful|professional|attractive|elegant|premium|nice|cool|stylish|outdated|bold|user[- ]friendly|intuitive|eye[- ]catching|stunning|aesthetic|fresh|badhiya|sundar|mast)\b/gi,
    "Could you share a reference that shows the look and feel you want?",
    2,
  );
  add(
    "Scope detail",
    /\b(?:easy|simple|basic|small|few|some|etc|and more|standard|similar|fast|lightweight|multi-page)\b/gi,
    "Which parts are essential for launch, and what can wait?",
  );
  add(
    "Target date",
    /\b(?:by |before |this |in |until )?(?:the )?(?:(?:end|start|middle|beginning) of (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:january|february|march|april|june|july|august|september|october|november|december)|(?:diwali|deepavali|holi|pongal|eid|christmas|navratri|durga puja|onam|new year|raksha bandhan|ganesh chaturthi|dussehra|valentine.?s day)(?: se pehle)?|weekend|q[1-4]|(?:our |the )?(?:wedding|opening|launch event|festival)|next (?:month|week|year|weekend)|(?:our )?demo day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|soon|asap|quickly|urgent(?:ly)?|as soon as possible|end of (?:the )?(?:month|week)|right away|jaldi|jaldi se jaldi|kal tak|agle (?:hafte|mahine|saal)|is (?:hafte|mahine))\b/gi,
    "What exact date do you want to go live?",
  );
  add(
    "Price range",
    /\b(?:affordable|cheap|low[- ]cost|budget[- ]friendly|reasonable|sasta|sasti|saste|kam budget)\b/gi,
    "What budget range should we work within?",
  );
  // Hindi script: common project words only. \b does not work here.
  const hi = (words: string) =>
    new RegExp(
      "(?<![\\u0900-\\u097F])(?:" + words + ")(?![\\u0900-\\u097F])",
      "g",
    );
  add("Deliverable", hi("वेबसाइट|ऐप|एप|लोगो|पोस्टर|वीडियो"));
  add("Feature", hi("ऑनलाइन ऑर्डर|ऑनलाइन बुकिंग|बुकिंग|भुगतान|पेमेंट|लॉगिन|मेन्यू|मेनू"));
  add("Timeline", hi("\\d+ (?:दिन|हफ्ते|हफ़्ते|महीने)(?: में| के अंदर)?"));
  add(
    "Budget",
    hi("(?:बजट )?₹?\\d[\\d,]* ?(?:हजार|हज़ार|लाख|करोड़|रुपये|रुपए)(?: रुपये)?"),
  );
  const counts = rows
    .filter((r) => ["Page scope", "Deliverable"].includes(r.label))
    .map((r) => ({
      r,
      n: r.quote
        .match(
          /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten)[ -]pages?\b/i,
        )?.[1]
        .toLowerCase(),
    }))
    .filter((x) => x.n);
  const words = [
    "",
    "one",
    "two",
    "three",
    "four",
    "five",
    "six",
    "seven",
    "eight",
    "nine",
    "ten",
  ];
  if (new Set(counts.map(({ n }) => Number(n) || words.indexOf(n!))).size > 1) {
    for (const { r } of counts) {
      r.status = "Unclear";
      r.question = "Which page count should we use for the quote?";
    }
  }
  const plain = rows.filter((r) => r.status === "Confirmed");
  // Competing values require human review, including corrections in a reply.
  for (const k of [
    "Timeline",
    "Budget",
    "Feature",
    "Deliverable",
    "Platform",
  ]) {
    const matches = rows.filter((r) => r.key === k && !aside(raw, r, rows));
    for (const r of matches) {
      const competing = ["Timeline", "Budget"].includes(k)
        ? new Set(
            matches.map((x) =>
              k === "Budget"
                ? amount(x.quote).join("-")
                : x.quote
                    .toLowerCase()
                    .replace(
                      /^(?:(?:by|on|before|due|within|in|until|the)\s+)+/,
                      "",
                    )
                    .replace(/ (?:mein|me|main|ke andar|tak)$/, "")
                    .replace(/[, ]/g, ""),
            ),
          ).size > 1
        : matches.some(
            (x) =>
              x !== r &&
              x.quote.toLowerCase() === r.quote.toLowerCase() &&
              x.status === "Unclear",
          );
      if (competing && !r.question.startsWith("Which page count")) {
        r.status = "Unclear";
        r.question =
          k === "Timeline"
            ? "Which date is the final launch deadline?"
            : k === "Budget"
              ? "Which amount is the agreed budget?"
              : "Should we include “" + r.quote + "” in the final scope?";
      }
    }
  }
  // A clear yes or no in a later reply settles what an earlier message raised.
  if (replies.length)
    for (const r of [...rows].sort((x, y) => x.a - y.a)) {
      if (!["Feature", "Deliverable", "Platform"].includes(r.key!)) continue;
      const start = replies.filter((n) => n <= r.a).pop();
      if (start === undefined || kept.includes(r.a)) continue;
      const same = rows.filter(
        (x) =>
          x.key === r.key &&
          x.a <= r.a &&
          x.quote.toLowerCase() === r.quote.toLowerCase(),
      );
      if (!same.some((x) => x.a < start)) continue;
      const said = decide(raw, r.a, r.b);
      if (!said) continue;
      for (const x of same) {
        x.resolved = said === "no" || x !== r;
        x.out = said === "no";
        x.status = said === "yes" && x === r ? "Confirmed" : "Unclear";
        x.question =
          x.status === "Confirmed"
            ? ""
            : "Should we include “" + x.quote + "” in the final scope?";
      }
      // After a yes, talking about it again is not a new doubt.
      if (said === "yes")
        for (const x of plain)
          if (
            x.key === r.key &&
            x.a > r.a &&
            x.quote.toLowerCase() === r.quote.toLowerCase()
          ) {
            x.status = "Confirmed";
            x.question = "";
          }
    }
  add(
    "Handoff",
    /\b(?:source code|zip file|live deployment|figma files?|pdf files?|hosting|domain name|print.ready files?)\b/gi,
  );
  add(
    "Responsibility",
    /\b(?:we|client|you|they|I)(?: will|['’]ll| can) (?:manage|maintain|handle|arrange|pay for|set up|approve|review|purchase|host) [^.!?;\n]{1,65}/gi,
  );
  const has = (k: string) =>
    rows.some((r) => r.key === k && r.status === "Confirmed");
  const facts = rows
    .filter((r) => r.status === "Confirmed")
    .map((r) => r.quote)
    .join(" ");
  function gap(label: string, question: string, priority = 1) {
    rows.push({
      label,
      a: -1,
      b: -1,
      quote: "",
      status: "Missing",
      question,
      priority,
    });
  }
  if (!rows.some((r) => r.label === "Deliverable"))
    gap("Deliverable", "What should we deliver at the end of this project?");
  if (
    /\b(?:web ?site|site|portfolio|app|store|shop|portal)\b/i.test(facts) &&
    !has("Page scope")
  )
    gap("Page list", "Which pages or screens should we include?");
  if (
    !has("Feature") &&
    !has("Menu interaction") &&
    !/poster|logo|flyer|brochure|business card|brand kit|report|video/i.test(
      facts,
    )
  )
    gap(
      "Functionality",
      "What should people be able to do with the finished product?",
    );
  if (
    /\bmenu\b/i.test(facts) &&
    !has("Menu interaction") &&
    !/order/i.test(facts)
  )
    gap(
      "Menu interaction",
      "Should customers just view the menu or also order online?",
    );
  if (/form|sign.up|signup/i.test(facts) && !has("Form destination"))
    gap("Form destination", "Where should form submissions go?", 2);
  if (
    !rows.some((r) => r.key === "Timeline") &&
    !rows.some((r) => r.key === "Target date")
  )
    gap("Timeline", "What exact date should we plan for?");
  if (
    !rows.some((r) => r.key === "Budget") &&
    !rows.some((r) => r.key === "Price range")
  )
    gap("Budget", "What budget range should we work within?");
  if (!has("Content owner"))
    gap(
      "Content owner",
      "Who will supply the text, images and brand assets?",
      2,
    );
  else if (!/copy|text|content/i.test(facts))
    gap("Written content", "Who will supply the final text?", 2);
  if (
    !rows.some(
      (r) =>
        r.label === "Acceptance" &&
        /done|approved|sign|complete|ready|criteria/i.test(r.quote),
    )
  )
    gap(
      "Acceptance",
      "Who approves the final work, and what checks must it pass?",
      3,
    );
  for (const r of rows) {
    if (
      (r.key === "Target date" && has("Timeline")) ||
      (r.key === "Price range" && has("Budget"))
    )
      r.resolved = true;
  }
  return rows.sort(
    (x, y) =>
      ["Confirmed", "Unclear", "Missing"].indexOf(x.status) -
        ["Confirmed", "Unclear", "Missing"].indexOf(y.status) || x.a - y.a,
  );
}

/** The part of the sentence around a quote. */
function clause(raw: string, r: { a: number; b: number }) {
  const cut =
    /[.!?\n;।]|,(?=\s*(?:so|but|and|we|i|now|please|ab|need|want|ignore|only|website|ek)\b)|\b(?:but|so|lekin|par)\b/gi;
  let s = 0;
  for (const m of raw.slice(0, r.a).matchAll(cut)) s = m.index + m[0].length;
  const x = raw.slice(r.b).search(new RegExp(cut.source, "i")),
    e = x < 0 ? raw.length : r.b + x;
  return {
    pre: raw.slice(s, r.a),
    post: raw.slice(r.b, e),
    cl: raw.slice(s, e),
  };
}
/** Dates that say when the work is due, not just when something happens. */
const due = (raw: string, r: Finding) =>
  /^(?:by|before|within|until|due)\b/i.test(r.quote) ||
  /\b(?:deadline|launch|live|ready|need|needed|due|deliver(?:y|ed)?|finish|tak|se pehle)\b/i.test(
    clause(raw, r).cl,
  );
/** An old price, or an event date beside a real deadline. It is not a rival answer. */
function aside(raw: string, r: Finding, rows: Finding[]) {
  if (r.key === "Budget")
    return PAST.test(clause(raw, r).cl.replace(r.quote, ""));
  return (
    r.key === "Timeline" &&
    !due(raw, r) &&
    rows.some((x) => x !== r && x.key === "Timeline" && due(raw, x))
  );
}
const ASK =
  /\b(?:need|needs|needed|want|wants|wanted|looking for|send (?:me|us)|give (?:me|us)|make (?:me|us)|require|requires|build|make|create|design|develop|redesign|get us|get me|would like|like to have|please|pls|can you|could you|should|must|add|include|after an?|chahiye|chaiye|chahie|banana|banani|banao|banwana|banwani|bana (?:do|dena|dijiye)|karwana|karwani)\b|चाहिए|बना|बनवा/i;
const CUE = {
  Budget:
    /\b(?:budget|pay|spend|afford|up ?to|max|maximum|within|under|price|tak|total)\b|बजट/i,
  Timeline:
    /\b(?:by|before|within|in|deadline|launch(?!ed)|live|ready|need|needed|due|deliver(?:y|ed)?|tak|se pehle|until)\b/i,
} as any;
const PAST =
  /\b(?:opened|closed|started|founded|launched|born|birthday|was|were|had|since|exams?|reopens?|married|already|spent|paid|raised|earn|made last|sold|quoted|charged|took|rent|salary|turnover|revenue|worth|per year|a month|ago|cost (?:us|me)|last (?:year|month|time))\b/i;
const OTHER =
  /\b(?:(?:[Mm]y|[Oo]ur|[Hh]is|[Hh]er|[Tt]heir|[Aa]|[Tt]he) (?:\w+ )?(?:boss|mom|mum|dad|father|mother|brother|sister|friend|wife|husband|partner|trainer|nephew|cousin|manager|neighbou?r|uncle|aunt)|competitors?|someone|[A-Z][a-z]+ (?:ji )?(?:ka|ki|ke)(?! liye)|[A-Z][a-z]+'s|client of mine)\b/;
/**
 * `replies` holds where each client reply starts, and `kept` the decisions the
 * freelancer has put back.
 */
export function analyze(
  raw: string,
  replies: number[] = [],
  kept: number[] = [],
): Finding[] {
  const rows = match(raw, replies, kept).map((r: any) => ({ ...r }));
  const asks = ASK.test(raw);
  for (const r of rows) {
    if (
      r.status !== "Confirmed" ||
      r.out !== undefined ||
      r.a < 0 ||
      !["Deliverable", "Feature", "Budget", "Timeline", "Platform"].includes(
        r.label,
      )
    )
      continue;
    const { pre, post, cl } = clause(raw, r);
    const extra = (pre + post).trim().split(/\s+/).filter(Boolean).length;
    let ok = true;
    if (r.label === "Platform")
      ok =
        !asks ||
        ASK.test(cl) ||
        extra <= 2 ||
        /\b(?:support|works? on|runs? on|compatible|using|publish(?:ed)?)\b/i.test(
          cl,
        );
    else if (r.label === "Deliverable" || r.label === "Feature") {
      ok =
        !asks ||
        ASK.test(cl) ||
        (extra <= 2 && !/\b(?:is|are|hai|was)\b/i.test(post));
      if (
        OTHER.test(pre) &&
        !/\b(?:and|&) (?:i|we)\b/i.test(pre) &&
        !/\b(?:boss|manager)\b[^,]*\b(?:wants|needs)\b/i.test(pre)
      )
        ok = false;
      if (
        /\b(?:anything but|except|leave out|ignore|not interested in)\b/i.test(
          pre,
        )
      )
        ok = false;
      if (
        r.label === "Deliverable" &&
        ((/(?<!\b(?:looking|searching|asking) )\bfor (?:my|our|the|a|an|his|her|their) (?:[\w-]+ ){0,3}$/i.test(
          pre,
        ) &&
          ASK.test(pre)) ||
          (/\b(?:meri|mere|hamari|hamare|apni|apne) (?:\w+ ){0,2}$/i.test(
            pre,
          ) &&
            /^ (?:\w+ )?ke liye/i.test(post)) ||
          /^ (?:launch party|company|agency|studio)\b/i.test(post) ||
          /\b(?:last|old|previous|for my last|last (?:year|month)['’]s) $/i.test(
            pre,
          ))
      )
        ok = false;
    } else
      ok =
        !PAST.test(cl.replace(r.quote, "")) &&
        !aside(raw, r, rows) &&
        (CUE[r.label].test(cl) || ASK.test(cl) || extra <= 2);
    if (!ok) {
      r.status = "Unclear";
      r.question = "Is “" + r.quote + "” part of this project?";
    }
  }
  return rows;
}
