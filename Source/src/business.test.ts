// @vitest-environment node
import { expect, it, vi } from "vitest";
import {
  after,
  basics,
  between,
  dateIn,
  dues,
  mentions,
  nextNumber,
  numberTaken,
  okGstin,
  overview,
  parts,
  priceIn,
  promised,
  pushFor,
  reminder,
  sampleJob,
  taxRows,
  wishText,
  worth,
  type Invoice,
} from "./business";
import { guide } from "./briefly";
import { create, review, type Book } from "./projects";
import { agreed } from "./quote";
import { backup, readBackup } from "./transfer";
vi.mock("./Account", () => ({ api: vi.fn() }));
const today = "2026-12-29";
const job = () => sampleJob(today);

it("bills each agreed payment once, and the parts add up", () => {
  const p = job();
  const all = parts(p);
  expect(all.map((x) => x.part)).toEqual([
    "To start",
    "On delivery",
    "all",
    "change:sample-change",
  ]);
  for (const x of all) {
    const net = x.lines.reduce((n, l) => n + Math.round(l.amount * 100), 0);
    expect(net + Math.round(x.tax * 100)).toBe(Math.round(x.total * 100));
    for (const across of [true, false])
      expect(
        taxRows({ ...x, across }).reduce(
          (n, r) => n + Math.round(r[1] * 100),
          0,
        ),
      ).toBe(Math.round(x.tax * 100));
  }
  expect(all[0].total + all[1].total).toBe(all[2].total);
  const with1 = (part: string) =>
    parts({ ...p, invoices: [{ part } as Invoice] })
      .filter((x) => !x.done)
      .map((x) => x.part);
  expect(with1("To start")).toEqual(["On delivery", "change:sample-change"]);
  expect(with1("all")).toEqual(["change:sample-change"]);
  // Odd paise still split without losing one.
  expect(taxRows({ gst: 5, tax: 0.05, across: false })).toEqual([
    ["CGST 2.5%", 0.02],
    ["SGST 2.5%", 0.03],
  ]);
  expect(parts(create(review(["Need a website"])))).toEqual([]);
});
it("numbers invoices without repeating one, and ignores the sample", () => {
  const p = create(review(["Need a website"]));
  p.invoices = ["INV-001", "INV-003"].map((no) => ({ no }) as Invoice);
  const book: Book = { active: "", projects: [p, job()] };
  expect(nextNumber(book)).toBe("INV-004");
  expect(numberTaken(book, "INV-003")).toBe(true);
  expect(nextNumber({ active: "", projects: [job()] })).toBe("INV-001");
  // The sample keeps its own count, so it never blocks or shifts real numbers.
  const used = { ...job(), invoices: [{ no: "INV-001" } as Invoice] };
  expect(nextNumber({ active: "", projects: [used] }, true)).toBe("INV-002");
  expect(numberTaken({ active: "", projects: [used] }, "INV-001")).toBe(false);
  expect(okGstin("27ABCDE1234F1Z5")).toBe(true);
  expect(okGstin("27ABCDE1234F1Z")).toBe(false);
});
it("works out real earnings and the price that meets a target", () => {
  const e = { hours: 60, extra: 14, costs: 6000, tax: 10, target: 750 };
  const r = worth(58000, e);
  expect(r.keep).toBe(46800);
  expect(Math.round(r.perHour)).toBe(632);
  expect(r.needed).toBe(67700);
  expect(worth(r.needed, e).perHour).toBeGreaterThanOrEqual(750);
  expect(worth(r.needed - 100, e).perHour).toBeLessThan(750);
  expect(worth(5000, { ...e, hours: 0, extra: 0 }).perHour).toBe(0);
  expect(worth(1000, e).keep).toBe(-5000);
});
it("reminds in the right tone without guessing anyone's gender", () => {
  const p = job();
  const late = dues(p).find((x) => x.name === "On delivery")!;
  expect(late).toMatchObject({ amount: 29500, day: "2026-12-23" });
  expect([0, 3, 4, 14, 15].map(pushFor)).toEqual([
    "Friendly",
    "Friendly",
    "Firm",
    "Firm",
    "Final",
  ]);
  expect(reminder(p, late, "Firm", false, today)).toContain("6 days late");
  for (const push of ["Friendly", "Firm", "Final"] as const) {
    const text = reminder(p, late, push, true, today);
    expect(text).toContain("₹29,500");
    expect(text).not.toMatch(/\b(?:raha|rahi|chahta|chahti|gaya|gayi) hoon\b/);
  }
  expect(reminder(p, { ...late, day: undefined }, "Firm", false)).toContain(
    "still open",
  );
});
it("reads the dates clients write, and leaves loose ones alone", () => {
  expect(dateIn("by 12 January 2027", today)).toBe("2027-01-12");
  expect(dateIn("by 5 March", today)).toBe("2027-03-05");
  expect(dateIn("March 5th", "2026-01-02")).toBe("2026-03-05");
  expect(dateIn("05/03/27", today)).toBe("2027-03-05");
  expect(dateIn("2 weeks", today)).toBe("");
  expect(dateIn("31 February", today)).toBe("");
  expect(between("2026-12-29", after("2026-12-29", 65))).toBe(65);
});
it("adds up money and dates over every project", () => {
  const o = overview({ active: "", projects: [job()] }, today);
  expect(agreed(job())).toBe(68440);
  expect(o).toMatchObject({
    deal: 68440,
    got: 29500,
    owed: 38940,
    overdue: 29500,
  });
  expect(o.late).toHaveLength(1);
  expect(o.soon.map((x) => x.day)).toEqual(["2027-01-07", "2027-01-19"]);
  const paid = { ...job(), paid: dues(job()).map((x) => ({ ...x, at: "" })) };
  expect(overview({ active: "", projects: [paid] }, today).owed).toBe(0);
});
it("lists the promised work and keeps it all in a backup", () => {
  expect(promised(job())).toEqual([
    "App",
    "Class booking for members",
    "Diet plan section",
  ]);
  const p = {
    ...job(),
    signoffs: [],
    invoices: [{ no: "INV-001" } as Invoice],
  };
  const back = readBackup(backup({ active: p.id, projects: [p] }));
  expect(back.projects[0]).toMatchObject({ due: p.due, invoices: p.invoices });
});
it("writes a brief the rules can read back", () => {
  const text = wishText({
    business: "bakery in Pune",
    what: "website",
    must: "Menu page\nOnline ordering\nContact form",
    not: "a chatbot",
    budget: 60000,
    day: "2027-02-12",
    content: "me",
    look: "",
    approver: "Meera",
  });
  const rows = review([text]).rows.filter((r) => !r.resolved);
  const sure = rows.filter((r) => r.status === "Confirmed");
  expect(sure.map((r) => r.label)).toEqual(
    expect.arrayContaining(["Budget", "Timeline", "Deliverable", "Feature"]),
  );
  expect(sure.some((r) => /chatbot/i.test(r.quote))).toBe(false);
});
it("sees what a pasted quote covers, rules out or never mentions", () => {
  const text =
    "Menu page and contact form. Total ₹38,000 plus GST. 50% advance. Online ordering is not included. 2 rounds of changes.";
  expect(mentions(text, "Menu page")).toBe("yes");
  expect(mentions(text, "Online ordering")).toBe("no");
  expect(mentions(text, "Photo gallery")).toBe("");
  expect(basics.map(([, re]) => mentions(text, re))).toEqual([
    "yes",
    "yes",
    "",
    "yes",
    "",
    "",
  ]);
  expect(priceIn(text)).toBe(38000);
  expect(priceIn("Design ₹10,000, build Rs. 25,000. Total Rs. 35,000")).toBe(
    35000,
  );
  expect(priceIn("I can do it for ₹1.2 lakh in 20 days")).toBe(120000);
  expect(priceIn("Ready in 25 days")).toBe(0);
});
it("points Ask Briefly at the right tool, not away from the brief", () => {
  const go = (q: string) => guide(q, job())?.steps?.[0]?.action;
  expect(go("How do I make an invoice?")).toBe("Invoice");
  expect(go("The payment is overdue")).toBe("Payment reminder");
  expect(go("Is this project worth it?")).toBe("Is it worth it?");
  expect(go("How does sign-off work?")).toBe("Delivery sign-off");
  expect(go("Which quotes should I pick?")).not.toBe("Business dashboard");
  for (const q of ["What is the deadline?", "When must it be delivered?"])
    expect(["Business dashboard", "Delivery sign-off"]).not.toContain(go(q));
});
