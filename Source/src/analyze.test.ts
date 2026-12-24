import { it, assert } from "vitest";
import { analyze } from "./analyze";
const cases: [string, string[], string[]][] = [
  ["Build a modern website quickly.", ["website"], ["modern", "quickly"]],
  [
    "Need a clean 4-page site for our bakery with menu and contact form by next month.",
    ["menu", "contact form", "4-page site for our bakery"],
    ["clean", "by next month"],
  ],
  ["Simple portfolio", ["portfolio"], ["Simple"]],
  [
    "Our current site looks outdated. Want something simple and mobile-friendly ASAP.",
    ["mobile-friendly"],
    ["outdated", "simple", "ASAP"],
  ],
  [
    "Need a sleek landing page with signup and pricing before our demo day.",
    ["landing page", "signup", "pricing"],
    ["sleek", "before our demo day"],
  ],
  ["No login or payments.", [], ["login", "payments"]],
  ["We will provide copy and photos.", ["We will provide copy and photos"], []],
  [
    "Launch by January 12, 2027. Budget is $2500.",
    ["by January 12, 2027", "Budget is $2500"],
    [],
  ],
  ["Launch March 5. Actually launch March 8.", [], ["March 5", "March 8"]],
  ["Include login. Remove login.", [], ["login"]],
  [
    "Use Webflow with 2 rounds of revisions.",
    ["Webflow", "2 rounds of revisions"],
    [],
  ],
  ["Maybe a shopping cart.", [], ["shopping cart"]],
  ["🚀 Website with SEO and SEO.", ["Website", "SEO"], []],
  ["<b>hello</b>", [], []],
];
for (const [text, yes, no] of cases)
  it(text, () => {
    let rows = analyze(text);
    for (const r of rows)
      if (r.status !== "Missing") assert.equal(text.slice(r.a, r.b), r.quote);
    for (const q of yes)
      assert(
        rows.some((r) => r.quote === q && r.status === "Confirmed"),
        q,
      );
    for (const q of no)
      assert(
        rows.some((r) => r.quote === q && r.status === "Unclear") &&
          !rows.some((r) => r.quote === q && r.status === "Confirmed"),
        q,
      );
  });
