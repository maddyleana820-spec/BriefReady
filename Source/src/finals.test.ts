import { describe, expect, it } from "vitest";
import { amount, analyze } from "./analyze";
import { create, review } from "./projects";
import {
  backup,
  from,
  merge,
  parseChat,
  readBackup,
  senders,
} from "./transfer";
const sure = (text: string, label: string) =>
  analyze(text)
    .filter((r) => r.label === label && r.status === "Confirmed")
    .map((r) => r.quote);
describe("amounts", () => {
  it.each([
    ["Budget around 50k.", 50000],
    ["Budget is 2 lakh.", 200000],
    ["Budget 40000.", 40000],
    ["I can pay ₹20,000.", 20000],
    ["budget 20 hazaar", 20000],
    ["Rs. 1.5 lakh", 150000],
    ["Budget 1 crore", 10000000],
  ])("%s", (text, n) => {
    const found = sure(text, "Budget");
    expect(found).toHaveLength(1);
    expect(amount(found[0])).toEqual([n]);
  });
  it.each([
    "We have 20k followers.",
    "Our app has 5 lakh users.",
    "10 thousand products",
    "Budget 15 days",
  ])("is not a budget: %s", (text) => expect(sure(text, "Budget")).toEqual([]));
  it("treats equal amounts as one budget and different ones as a conflict", () => {
    expect(sure("Budget is 2 lakh. That is ₹200,000.", "Budget")).toHaveLength(
      2,
    );
    expect(sure("Budget is 2 lakh. Budget is 3 lakh.", "Budget")).toEqual([]);
  });
});
it("reads what users do and ignores features of an old site", () => {
  expect(
    sure("App where members can book classes and pay monthly.", "Feature"),
  ).toEqual(["members can book classes and pay monthly"]);
  expect(
    sure(
      "Patients should be able to book visits and get reminders.",
      "Feature",
    ),
  ).toEqual(["Patients should be able to book visits", "reminders"]);
  expect(sure("Our previous site had checkout.", "Feature")).toEqual([]);
});
it("reads Hinglish and keeps citations exact", () => {
  const text =
    "Website chahiye 15 din mein, budget 20 hazaar. Chatbot nahi chahiye. Photos hum denge.";
  expect(sure(text, "Timeline")).toEqual(["15 din mein"]);
  expect(sure(text, "Feature")).toEqual([]);
  expect(sure(text, "Content owner")).toEqual(["Photos hum denge"]);
  for (const r of analyze(text))
    if (r.quote) expect(text.slice(r.a, r.b)).toBe(r.quote);
});
it("stays fast on the longest input", () => {
  for (const seed of [
    "users can ",
    "budget is ",
    "1,",
    "photos aur ",
    "around ",
  ]) {
    const t = performance.now();
    analyze(seed.repeat(3000).slice(0, 15000));
    expect(performance.now() - t).toBeLessThan(1500);
  }
});
it("imports Android and iPhone WhatsApp exports", () => {
  const android =
    "12/02/27, 10:15 pm - Messages and calls are end-to-end encrypted.\n12/02/27, 10:16 pm - Asha: Need a website\nwith a menu\n12/02/27, 10:17 pm - Me: Sure\n12/02/27, 10:18 pm - Asha: <Media omitted>\n12/02/27, 10:19 pm - Asha: Budget 20k";
  const chat = parseChat(android);
  expect(senders(chat)).toEqual(["Asha", "Me"]);
  expect(from(chat, "Asha")).toBe("Need a website\nwith a menu\nBudget 20k");
  expect(parseChat("[12/02/27, 10:16:01 PM] Ravi K: Hello")).toEqual([
    { from: "Ravi K", text: "Hello" },
  ]);
  expect(parseChat("just some text")).toEqual([]);
});
it("restores a backup, keeps the newer project and rejects damaged files", () => {
  const a = { ...create(review(["Build a website."])), time: 1 };
  const book = { active: a.id, projects: [a] };
  expect(readBackup(backup(book)).projects[0].review).toEqual(a.review);
  const newer = { ...a, time: 2 };
  expect(merge(book, { active: "", projects: [newer] }).projects).toEqual([
    newer,
  ]);
  for (const bad of [
    "{}",
    "nope",
    '{"app":"briefready","book":{"projects":[{"id":"x"}]}}',
  ])
    expect(() => readBackup(bad)).toThrow();
});
