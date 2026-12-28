import { expect, it } from "vitest";
import { build } from "./model";
import { create } from "./projects";
import { hello, pasted, reply } from "./briefly";
const gym =
  "Need an app for my gym in Pune. Members can book classes. Budget 40k.";
const empty = create(build([])),
  open = create(build([gym]));
it("spots a pasted client message but not a question", () => {
  const long = gym + " No chatbot please, and keep the design simple.";
  expect(pasted(long)).toBe(true);
  expect(reply(long, empty).steps![0]).toMatchObject({
    action: "New review",
    text: long,
  });
  for (const q of [
    "What should I ask next?",
    "Write a reply to the client that says I need the budget and the launch date for the website",
    "How do I price a website when the client has not told me a budget or what they want?",
  ])
    expect(pasted(q)).toBe(false);
});
it("helps with the website before there is a project", () => {
  expect(hello(empty)).toMatch(/Paste your client/);
  expect(reply("What can you do?", empty).answer).toMatch(/spot extra work/);
  expect(reply("Is my data private?", empty).answer).toMatch(/in your browser/);
  // No dead ends: tools that need a project lead to New review first.
  expect(reply("How do I price a project?", empty).steps![0].action).toBe(
    "New review",
  );
  expect(reply("What is the capital of France?", empty).answer).toMatch(
    /can’t answer/,
  );
});
it("keeps project questions about the project", () => {
  expect(hello(open)).toMatch(/details are confirmed/);
  expect(reply("budget?", open).quotes.join()).toMatch(/40k/);
  expect(reply("What should I ask next?", open).steps![0].action).toBe(
    "Client approval",
  );
  expect(reply("Is anything extra work?", open).answer).toMatch(
    /No extra work/,
  );
  expect(reply("How do I get it approved?", open).steps![0].action).toBe(
    "Client approval",
  );
});
