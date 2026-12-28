import { describe, expect, it } from "vitest";
import { analyze } from "./analyze";
import { fresh } from "../benchmark/fresh";
import { heldout, mark } from "../benchmark/heldout";
import { demo, demoChange, request } from "./demo";
import { hinglish } from "./hinglish";
import { format, tones } from "./model";
import {
  changes,
  create,
  nameOf,
  review,
  revise,
  score,
  wanted,
} from "./projects";
import { work } from "./quote";

const text = "Need a website with a contact form and a chatbot. Budget 40k.";
const at = (r: ReturnType<typeof review>, quote: string) =>
  r.rows.findIndex((x) => x.quote === quote);

describe("Not wanted", () => {
  it("leaves the work, the questions and the score, and is listed in the brief", () => {
    const r = review([text], "General", "Shop");
    const next = wanted(r, at(r, "chatbot"), false);
    expect(next.title).toBe("Shop");
    expect(work(next.rows)).not.toContain("Chatbot");
    expect(next.questions.some((q) => q.text.includes("chatbot"))).toBe(false);
    expect(next.fields["Not included"]).toBe("chatbot");
    expect(format(next, tones[0], "Draft brief")).toContain("Not included");
    expect(score(next).total).toBe(score(r).total - 1);
    expect(changes(r, next).removed).toEqual(["Feature · “chatbot”"]);
  });
  it("drops the question about a form nobody wants, and brings it back", () => {
    const r = review([text]);
    const asks = (x: typeof r) =>
      x.questions.some((q) => q.text === "Where should form submissions go?");
    expect(asks(r)).toBe(true);
    const next = wanted(r, at(r, "contact form"), false);
    expect(asks(next)).toBe(false);
    const back = wanted(next, at(next, "contact form"), true);
    expect(asks(back)).toBe(true);
    expect(back.fields).toEqual(r.fields);
  });
  it("survives a reply, but a new mention counts again", () => {
    const r = review([text]);
    const out = wanted(r, at(r, "chatbot"), false);
    const quiet = review([text, "Launch by 3 March."], "General", "", out.rows);
    expect(quiet.fields["Not included"]).toBe("chatbot");
    const again = review(
      [text, "Actually add the chatbot."],
      "General",
      "",
      out.rows,
    );
    expect(again.rows.some((x) => x.quote === "chatbot" && !x.resolved)).toBe(
      true,
    );
  });
});
it("names a project from the client's words, without cutting an emoji", () => {
  expect(nameOf(review(["Need an app for my gym in Pune."]))).toBe("Gym app");
  expect(nameOf(review(["🎂".repeat(80)]))).toBe("🎂".repeat(52));
  expect(nameOf(review([text], "General", "Mine"))).toBe("Mine");
});
it("translates every question the rules can ask", () => {
  const seen = new Set<string>();
  for (const preset of [
    "General",
    "Website",
    "Mobile app",
    "Branding",
    "E-commerce",
    "Video",
  ] as const)
    for (const t of [
      text,
      "Hello",
      "Maybe an app later, 3 pages, or 5 pages. Budget 20k. Budget 30k. By 1 May. By 9 May. modern, simple, cheap, soon",
    ])
      for (const q of review([t], preset).questions) seen.add(q.text);
  expect(seen.size).toBeGreaterThan(20);
  expect([...seen].filter((q) => hinglish(q) === q)).toEqual([]);
  const r = review([text]);
  expect(format(r, tones[3], "Questions")).toContain("Form bharne par");
});
it("builds the demo from fixed words and the visitor's answers", () => {
  const first = demo();
  expect(first.questions).toHaveLength(4);
  expect(first.brief).toContain("₹60,000");
  const next = demo(["Launch by 5 March 2027."]);
  expect(next.brief).toContain("5 March 2027");
  expect(next.title).toBe(first.title);
  expect(request).toContain("60k");
  expect(demoChange().doc).toContain("₹8,000");
});
it("reports its own accuracy, mistakes included", () => {
  const r = mark(fresh);
  expect(r.found + r.misses.length).toBe(r.facts);
  expect(r.held + r.wrong.length).toBe(r.traps);
  // A drop here means a rule change made unseen messages worse.
  expect(r.found).toBeGreaterThanOrEqual(64);
  expect(r.held).toBeGreaterThanOrEqual(20);
  const old = mark(heldout);
  expect(old.misses).toEqual([]);
  expect(old.wrong).toEqual([]);
});
it("tells a deadline from an event, and a budget from an old price", () => {
  const sure = (t: string) =>
    analyze(t)
      .filter((r) => r.status === "Confirmed")
      .map((r) => r.quote);
  expect(
    sure("We need a poster. The fair is on 4 May. Ready by 1 May."),
  ).toContain("by 1 May");
  expect(
    sure("Need a logo. The last one cost us 9k. Our budget is 5k."),
  ).toContain("budget is 5k");
  // Two real deadlines or budgets still have to be asked about.
  expect(
    sure("Need a logo by 1 May. Please deliver by 9 May.").join(),
  ).not.toContain("May");
  expect(sure("Need a logo. Budget is 5k. Budget is 9k.").join()).not.toContain(
    "k.",
  );
});
it("keeps payments marked as received when the brief changes", () => {
  const p = {
    ...create(review([text])),
    paid: [{ name: "To start", amount: 1, at: "" }],
  };
  expect(revise(p, review([text, "Add a blog."])).paid).toEqual(p.paid);
});
