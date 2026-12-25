// @vitest-environment node
import { expect, it, vi } from "vitest";
import { create, report, review, revise, type Project } from "./projects";
import {
  agreed,
  budget,
  okUpi,
  paper,
  priced,
  quoteText,
  rupees,
  spread,
  stages,
  totals,
  upiLink,
  work,
  type Quote,
} from "./quote";
import { addFinding, answer, facts, uncovered } from "./helper";
import { asks, stateOf, withLive, type Room } from "./room";
vi.mock("./Account", () => ({ api: vi.fn() })); // needs a browser
const first =
  "Hi! I need an app for my gym in Pune with login and class booking. I also want a diet plan section. Budget 40k.";
const quote: Quote = {
  items: [
    { text: "Login", amount: 10001 },
    { text: "Booking", amount: 23332 },
  ],
  gst: 18,
  plan: "Three stages",
  payee: "Asha & Co",
  upi: "asha@okbank",
};
const gym = (): Project =>
  create(review([first], "Mobile app", "Gym"), "Mobile app");

it("adds GST and splits payments without losing a paisa", () => {
  expect(totals(quote.items, 18)).toEqual({
    net: 33333,
    tax: 5999.94,
    total: 39332.94,
  });
  const sum = stages(quote).reduce((n, s) => n + Math.round(s.amount * 100), 0);
  expect(sum).toBe(3933294);
  expect(rupees(250000)).toBe("₹2,50,000");
  const parts = spread(
    [1, 2, 3].map((x) => ({ text: "" + x, amount: 0 })),
    40000,
  );
  expect(parts.reduce((n, x) => n + x.amount, 0)).toBe(40000);
});
it("reads only rupee budgets the client stated", () => {
  expect(budget(review([first]).rows)).toBe(40000);
  expect(budget(review(["Need a website. Budget is $800."]).rows)).toBe(0);
  expect(budget(review(["Need a website."]).rows)).toBe(0);
});
it("puts a complete quote in the wording the client signs", () => {
  const p = gym();
  expect(paper({ ...p, quote })).toBe(paper(p) + "\n\n" + quoteText(quote));
  const half = { ...quote, items: [{ text: "Login", amount: 0 }] };
  expect(priced(half)).toBe(false);
  expect(paper({ ...p, quote: half })).toBe(paper(p));
});
it("builds a UPI link with only the payee, amount and a clean note", () => {
  const u = new URL(upiLink(quote, 15733.2, "Gym & app\n#1"));
  expect(u.protocol).toBe("upi:");
  expect(Object.fromEntries(u.searchParams)).toEqual({
    pa: "asha@okbank",
    pn: "Asha & Co",
    am: "15733.20",
    cu: "INR",
    tn: "Gym  app1",
  });
  expect(okUpi("asha@okbank")).toBe(true);
  expect(okUpi("asha@okbank&am=1")).toBe(false);
  expect(okUpi("asha@example.com/x")).toBe(false);
});
it("adds approved changes to the approved quote, not to a newer draft", () => {
  const approval = { name: "C", channel: "", note: "", at: "" };
  const done = { ...gym(), quote, approval };
  let p = revise(
    done,
    review([first, "Please also add a chatbot."], "Mobile app", "Gym"),
  );
  expect(
    report(p)
      .sources.map((x) => x.quote)
      .join(),
  ).toMatch(/chatbot/i);
  const extra = {
    id: "1",
    source: "x",
    text: "Chatbot",
    quote: "",
    amount: 8000,
    days: 5,
    gst: 18,
    sent: "",
  };
  p = {
    ...p,
    quote: { ...quote, items: [{ text: "New", amount: 9 }] },
    extras: [extra],
  };
  expect(agreed(p)).toBe(39332.94);
  p.extras = [
    { ...extra, decision: { ok: true, name: "C", at: "", receipt: "" } },
  ];
  expect(agreed(p)).toBe(48772.94);
});
it("finds words no rule covers and keeps them when a reply arrives", () => {
  const p = gym();
  const hint = uncovered(p).find((x) => /diet plan/.test(x.quote))!;
  expect(hint).toBeTruthy();
  expect(uncovered(p).every((x) => first.includes(x.quote))).toBe(true);
  const next = addFinding(p, hint)!;
  expect(work(next.rows).join()).toMatch(/^.*Diet plan section/);
  expect(addFinding({ ...p, review: next }, hint)).toBeUndefined();
  expect(addFinding(p, { ...hint, quote: "never written" })).toBeUndefined();
  const later = review(
    [first, "Launch by 12 January 2027."],
    "Mobile app",
    "Gym",
    next.rows,
  );
  expect(later.rows.some((r) => r.added && /diet plan/.test(r.quote))).toBe(
    true,
  );
  const edited = review(["A bakery site."], "General", "", next.rows);
  expect(edited.rows.some((r) => r.added)).toBe(false);
});
it("answers from the client's own words", () => {
  const p = gym();
  for (const q of [
    "budget?",
    "when is the launch",
    "What did the rules miss?",
    "is there a diet section",
    "Is anything extra work?",
    "Write a reply to the client",
    "What should I ask next?",
  ]) {
    const r = answer(q, p);
    expect(r.answer).toBeTruthy();
    for (const x of r.quotes) expect(first).toContain(x);
  }
  expect(answer("budget?", p).quotes.join()).toMatch(/40k/);
  expect(answer("What did the rules miss?", p).hints!.length).toBeGreaterThan(
    0,
  );
  expect(facts(p)).toMatch(/Mobile app/);
});
it("turns files solid as the client answers", () => {
  const p = gym();
  const open = p.review.rows.find(
    (r) => r.status === "Missing" && /when|date|launch/i.test(asks(r)),
  )!;
  expect(stateOf(asks(open), "")).toBe("");
  expect(stateOf(asks(open), "12 January 2027")).toBe("Confirmed");
  expect(stateOf(asks(open), "ASAP")).toBe("Unclear");
  const room = {
    questions: [asks(open)],
    live: { states: ["Confirmed"], at: 1 },
    now: 2,
    answers: null,
    approval: null,
  } as unknown as Room;
  const i = p.review.rows.indexOf(open);
  expect(withLive(p.review.rows, room)[i].status).toBe("Confirmed");
  expect(p.review.rows[i].status).toBe("Missing");
  const done = { ...room, answers: { list: [], at: "t" } };
  expect(withLive(p.review.rows, done, "t")).toBe(p.review.rows);
});
