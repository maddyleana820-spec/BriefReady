import { expect, it } from "vitest";
import { samples } from "./analyze";
import { build, format, tones } from "./model";
const base = samples["Bakery website"];
it("closes the menu, form and deadline questions after a specific reply", () => {
  const answer =
    "The menu is view-only. Send form submissions to hello@example.com. Launch by January 12, 2027.";
  const s = build([base, answer]);
  expect(
    s.questions.some((q) => /menu|submissions|go live/i.test(q.text)),
  ).toBe(false);
  expect(s.fields.Timeline).toContain("January");
  expect(s.fields["Pages & features"]).toContain("hello@example.com");
  for (const r of s.rows.filter((x) => x.quote))
    expect(s.messages.join("\n\n").slice(r.a, r.b)).toBe(r.quote);
});
it("keeps tentative features out of checklist commitments", () => {
  const s = build(["Build a website. Maybe login."]);
  expect(
    s.list.some(
      (x) => x.text.includes("login") && !x.text.includes("To be confirmed"),
    ),
  ).toBe(false);
});
it("exports only selected questions and sorts by priority", () => {
  const s = build([base]);
  s.questions = [
    { text: "later", p: 3, checked: true },
    { text: "first", p: 1, checked: true },
    { text: "skip", p: 2, checked: false },
  ];
  const text = format(s, tones[2], "Questions");
  expect(text).toMatch(/first[\s\S]*later/);
  expect(text).not.toContain("skip");
});
it("does not promote unexplained budget changes", () => {
  const s = build(["Budget is $1000.", "Budget is $1500."]);
  expect(s.fields["Budget & platform"]).toBe("To be confirmed");
});
it("preserves manual text and checked items in email", () => {
  const s = build([base]);
  s.fields.Timeline = "Awaiting call";
  s.list[0].checked = true;
  expect(format(s, tones[1])).toMatch(/Hi,[\s\S]*Awaiting call[\s\S]*\[x\]/);
});
