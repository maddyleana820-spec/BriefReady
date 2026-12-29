import { describe, expect, it, vi } from "vitest";
import { review, report, wanted, changes, score } from "./projects";
import { replyFrom } from "./transfer";

vi.stubGlobal("location", { hostname: "", protocol: "https:", port: "" });
const { stateOf } = await import("./room");

const base =
  "I run a gym in Pune. Need an app where members can book classes. Budget is 60k. Maybe a chatbot too. Want something clean.";
const bot = (r: ReturnType<typeof review>) =>
  r.rows.filter((x) => /chatbot/i.test(x.quote));
const state = (...messages: string[]) => {
  const all = bot(review(messages));
  const open = all.filter((x) => !x.resolved);
  return open.length ? open.map((x) => x.status).join() : "out";
};
describe("A client's clear yes or no", () => {
  it.each([
    "No chatbot.",
    "No, we don’t need a chatbot",
    "We don't want the chatbot anymore.",
    "Skip the chatbot for now",
    "Launch by 15 March 2027. No chatbot please. We will provide the photos.",
    "Please leave the chatbot out.",
    "Chatbot is not needed",
    "Chatbot nahi chahiye",
    "No chatbot, but add a contact form.",
  ])("takes it out: %s", (m) => expect(state(base, m)).toBe("out"));
  it.each([
    "Yes, include the chatbot.",
    "Yes chatbot",
    "Yes, we need the chatbot too",
    "Please add the chatbot.",
    "Actually add the chatbot.",
    "haan chatbot chahiye",
    "Chatbot bhi chahiye",
  ])("confirms it: %s", (m) => expect(state(base, m)).toBe("Confirmed"));
  it.each([
    "Not sure about the chatbot yet",
    "No chatbot yet?",
    "Maybe the chatbot later",
    "No, chatbot is needed",
    "No, chatbot",
    "Don't skip the chatbot",
    "Do we need a chatbot?",
    "How much is the chatbot?",
    "Yes, my friend has a chatbot",
    "Yes, if the chatbot is cheap",
    "No chatbot issues so far",
    "No chatbot or blog problems",
    "We don't need a chatbot as good as theirs",
  ])("leaves it open: %s", (m) =>
    expect(state(base, m)).toMatch(/^Unclear(,Unclear)*$/),
  );
  it("only settles what an earlier message raised", () => {
    expect(state("Need an app. Maybe a chatbot. No chatbot.")).toMatch(
      /Unclear/,
    );
    expect(state("Need an app.", "No chatbot.")).toBe("Unclear");
  });
  it("follows the latest answer", () => {
    expect(state(base, "No chatbot.", "Yes, add the chatbot.")).toBe(
      "Confirmed",
    );
    expect(state(base, "Yes, add the chatbot.", "No chatbot.")).toBe("out");
    expect(state(base, "No chatbot.", "Maybe the chatbot after all")).toBe(
      "Unclear",
    );
  });
  it("stays settled when a confirmed feature is mentioned again", () => {
    const again = "The chatbot should answer questions about timings.";
    expect(state(base, "Yes, add the chatbot.", again)).toMatch(
      /^Confirmed(,Confirmed)*$/,
    );
    expect(
      state(base, "Yes, add the chatbot.", "Please add the chatbot."),
    ).toBe("Confirmed");
    expect(
      state(base, "Yes, add the chatbot.", "Maybe skip the chatbot, not sure"),
    ).toContain("Unclear");
  });
  it("closes the question and the conflict, and says so in the brief", () => {
    const before = review([base]),
      no = review([base, "No chatbot."], "General", "", before.rows),
      yes = review([base, "Yes, include the chatbot."]);
    for (const r of [no, yes]) {
      expect(r.questions.some((q) => /chatbot/.test(q.text))).toBe(false);
      expect(r.fields["Open decisions"]).not.toContain("chatbot");
      const p = { review: r, versions: [] } as any;
      expect(report(p).conflicts).toEqual([]);
    }
    expect(no.fields["Not included"]).toBe("chatbot");
    expect(yes.fields["Not included"]).toBeUndefined();
    expect(yes.fields["Pages & features"]).toContain("chatbot");
    expect(score(yes).done).toBe(score(before).done + 1);
    expect(changes(before, yes).confirmed.join()).toContain("chatbot");
  });
  it("lets the freelancer put it back, and keeps that after another reply", () => {
    const no = review([base, "No chatbot."]);
    const back = wanted(
      no,
      no.rows.findIndex((x) => x.out),
      true,
    );
    expect(bot(back).every((x) => !x.resolved)).toBe(true);
    const later = review(
      [base, "No chatbot.", "We will provide photos."],
      "General",
      "",
      back.rows,
    );
    expect(bot(later).some((x) => !x.resolved)).toBe(true);
  });
  it("lets a yes undo the freelancer's Not wanted", () => {
    const r = review([base]);
    const out = wanted(
      r,
      r.rows.findIndex((x) => x.quote === "chatbot"),
      false,
    );
    const next = review(
      [base, "Yes, add the chatbot."],
      "General",
      "",
      out.rows,
    );
    expect(next.fields["Not included"]).toBeUndefined();
    expect(next.fields["Pages & features"]).toContain("chatbot");
  });
  it("still asks where a newly confirmed form should go", () => {
    const r = review([
      "Need a site. Maybe a contact form.",
      "Yes, add the contact form.",
    ]);
    expect(r.questions.some((q) => /form submissions/.test(q.text))).toBe(true);
  });
  it("reads a bare answer on the client's page", () => {
    const q = review([base]).questions.find((x) =>
      /chatbot/.test(x.text),
    )!.text;
    for (const a of ["Yes", "yes please", "haan", "हाँ"]) {
      expect(state(base, replyFrom([q], [a]))).toBe("Confirmed");
      expect(stateOf(q, a)).toBe("Confirmed");
    }
    for (const a of ["No", "No thanks.", "nahi", "No chatbot"]) {
      expect(state(base, replyFrom([q], [a]))).toBe("out");
      expect(stateOf(q, a)).toBe("Confirmed");
    }
    expect(state(base, replyFrom([q], ["maybe"]))).toBe("Unclear");
  });
});
