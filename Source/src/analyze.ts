export const statuses = ["Confirmed", "Unclear", "Missing"] as const;
export type Status = (typeof statuses)[number];
export type Finding = {
  label: string;
  key?: string;
  status: Status;
  question: string;
  priority: number;
  resolved?: boolean;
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

export function analyze(raw: string) {
  const rows: Finding[] = [];
  function add(label: string, re: RegExp, q = "", priority = 1, key = label) {
    for (const m of raw.matchAll(re)) {
      let a = m.index,
        b = a + m[0].length;
      if (rows.some((r) => a < r.b && b > r.a)) continue;
      const prior = raw
        .slice(Math.max(0, a - 100), a)
        .split(/[.!?;\n]|\b(?:but|instead)\b/i)
        .pop()!;
      const after = raw.slice(b, b + 45);
      const doubt =
        /\b(?:considering|perhaps|not sure|undecided|potential|possible|remove|drop|skip|cancel|maybe|might|possibly|optional|no|not|never|exclude|without|don.t|won.t|could consider|or|unsure|avoid|existing|current|later|if possible)\b/i.test(
          prior,
        ) ||
        /^\s*(?:or\b|is excluded|is unnecessary|is optional|isn.t|is not|later\b|\?)/i.test(
          after,
        );
      const question =
        q ||
        (doubt
          ? "Could you confirm whether “" + m[0] + "” is in scope for launch?"
          : "");
      if (raw.slice(a, b) !== m[0]) throw Error("Citation mismatch");
      rows.push({
        label,
        key,
        a,
        b,
        quote: m[0],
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
  add(
    "Deliverable",
    /\b(?:(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single|multi)[ -]pages? )?(?:(?:bakery|business|portfolio|e-?commerce|restaurant|company|online|personal|marketing|responsive|mobile|web|shopify|wordpress) )?(?:web ?site|site|landing page|portfolio|store|shop|application|app|dashboard|brochure|flyer|pitch deck|presentation|brand identity|logo|poster|newsletter|web portal|blog|redesign|business cards?|brand kit|resume|web apps?|mobile apps?|wireframes?|prototype|video|report|social media posts?)s?\b(?: for (?:our|my|the) (?:bakery|shop|business|company|restaurant|studio|school|startup|brand))?/gi,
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
    /\b(?:loyalty program|customer portal|chat support|wishlist|blog section|membership|multi.language|product filters?|newsletter signup|contact form|contact us form|appointment scheduler|product listings?|reservations?|online orders?|live chat|file uploads?|shopping basket|user accounts?|database|product search|push notifications?|API integration|email alerts?|menu|mobile[- ]friendly|responsive(?: design)?|sign[- ]?up(?: form)?|log[- ]?in|registration|authentication|(?:online )?(?:booking|ordering|payments?)(?: system| gateway)?|shopping cart|cart|checkout|search(?: bar)?|filtering|reviews|maps?|chatbot|whatsapp|analytics|seo|cms|admin panel|social links|dark mode|product catalog(?:ue)?|testimonials|image slider|integration|newsletter form|form|stripe|paypal)\b/gi,
  );
  add(
    "Timeline",
    /\b(?:by |before |on |until |due |within |in )?(?:\d{4}-\d\d?-\d\d?|\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|(?:\d{1,2}(?:st|nd|rd|th)? (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]* \d{1,2}(?:st|nd|rd|th)?)(?:,? \d{4})?|\d+ (?:days?|weeks?|months?))\b/gi,
  );
  add(
    "Budget",
    /(?:(?:budget(?: is| of|:)?|under|up to|max|below|around) *)?(?:(?:[$€£₹]|USD|INR|Rs\.?) *\d[\d,.]*\d[kK]?|\d[\d,.]*\d *[kK]? *(?:dollars|rupees|USD|INR|euros))\b/gi,
  );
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
    /\b(?:modern|sleek|clean|minimal(?:ist)?|beautiful|professional|attractive|elegant|premium|nice|cool|stylish|outdated|bold|user[- ]friendly|intuitive|eye[- ]catching|stunning|aesthetic|fresh)\b/gi,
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
    /\b(?:by |before |this )?(?:next (?:month|week|year|weekend)|(?:our )?demo day|monday|tuesday|wednesday|thursday|friday|saturday|sunday|tomorrow|soon|asap|quickly|urgent(?:ly)?|as soon as possible|end of (?:the )?(?:month|week)|right away)\b/gi,
    "What exact date do you want to go live?",
  );
  add(
    "Price range",
    /\b(?:affordable|cheap|low[- ]cost|budget[- ]friendly|reasonable)\b/gi,
    "What budget range should we work within?",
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
  // Competing values require human review, including corrections in a reply.
  for (const k of [
    "Timeline",
    "Budget",
    "Feature",
    "Deliverable",
    "Platform",
  ]) {
    const matches = rows.filter((r) => r.key === k);
    for (const r of matches) {
      const competing = ["Timeline", "Budget"].includes(k)
        ? new Set(
            matches.map((x) =>
              x.quote
                .toLowerCase()
                .replace(
                  /^(?:(?:budget(?: is| of|:)?|by|on|before|due)\s*)/i,
                  "",
                )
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
