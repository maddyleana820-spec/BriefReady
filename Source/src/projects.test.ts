import { it, expect } from "vitest";
import {
  migrate,
  create,
  review,
  score,
  report,
  changes,
  revise,
} from "./projects";
const first = review(
  ["Build a 3-page website with login. Budget is $800. Launch May 8."],
  "Website",
);
it("preserves legacy reviews without creating duplicate saves", () => {
  const book = migrate(first);
  expect(book.projects[0].review).toEqual(first);
  expect(migrate({ ...first, library: book })).toBe(book);
});
it("counts only live findings and excludes resolved timing", () => {
  const r = review(["Website ASAP.", "Launch by May 6."]);
  expect(score(r).total).toBe(r.rows.length - 1);
  expect(score(r).value).toBe(
    Math.round((100 * score(r).done) / score(r).total),
  );
});
it("checks conflicts and identifies added work against a baseline", () => {
  const r = review([
    ...first.messages,
    "Add checkout. Change to 6 pages. Budget is $950. Launch May 10.",
  ]);
  const p = revise(create(first), r, "Reply");
  expect(report(p).conflicts.map((x) => x.label)).toEqual(
    expect.arrayContaining(["Budget", "Timeline", "Page count"]),
  );
  expect(report(p).additions).toContain("Feature · “checkout”");
  expect(changes(first, r).removed.some((x) => x.includes("$800"))).toBe(true);
  expect(r.fields.Timeline).toBe("To be confirmed");
});
it("retains an approved snapshot after editing and uses it as the baseline", () => {
  const p = {
    ...create(first),
    approval: {
      name: "Test",
      at: "2027-03-03",
      channel: "Email",
      note: "Example",
    },
  };
  const next = revise(p, review([...first.messages, "Add a chatbot."]));
  expect(next.approval).toBeUndefined();
  expect(next.versions[0].approval?.name).toBe("Test");
  expect(report(next).baseline).toBe("last approved version");
});
it("includes project-specific decisions in the checklist and questions", () => {
  for (const [type, label] of [
    ["Mobile app", "Store release"],
    ["Website", "Hosting"],
    ["Branding", "Usage rights"],
    ["E-commerce", "Payment provider"],
    ["Video", "Runtime"],
  ] as const) {
    const r = review(["Please help us."], type);
    const x = r.rows.find((f) => f.label === label)!;
    expect(r.questions.some((q) => q.text === x.question)).toBe(true);
    expect(r.list.some((q) => q.text.includes(label))).toBe(true);
  }
});
import { scenario, priorities } from "./projects";
it("shows the reply behind newly added work", () => {
  const p = scenario();
  expect(report(p).sources.map((s) => s.quote)).toEqual([
    "checkout",
    "chatbot",
  ]);
  expect(
    report(p).sources.every(
      (s) => s.source === "Reply 1" && s.message.includes(s.quote),
    ),
  ).toBe(true);
  expect(priorities(p.review).reduce((sum, g) => sum + g.count, 0)).toBe(
    score(p.review).total - score(p.review).done,
  );
});
it("does not report a resolved suggestion as extra work", () => {
  const p = create(review(["Build a website. Maybe checkout."]));
  const next = revise(
    p,
    review(["Build a website. Include checkout."]),
    "Edit",
  );
  expect(report(next).additions).toEqual([]);
});
