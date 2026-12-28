import { afterEach, expect, it, vi } from "vitest";
import { chat, readImage } from "./ai";
import { gemini } from "./gemini";
import { provider } from "./provider";
afterEach(() => vi.unstubAllGlobals());
const answer = (body: unknown, status = 200) => {
  const f = vi.fn(async (_url: string, _init: RequestInit) =>
    Response.json(body, { status }),
  );
  vi.stubGlobal("fetch", f);
  return f;
};
const said = (value: unknown, finishReason = "STOP") => ({
  candidates: [
    {
      finishReason,
      content: {
        parts: [
          { text: "private notes", thought: true },
          { text: JSON.stringify(value) },
        ],
      },
    },
  ],
});
const ai = gemini({ GEMINI_API_KEY: " test-key \n" })!;

it("picks the AI the site has a key for", () => {
  expect(provider({})).toEqual({});
  expect(provider({ GEMINI_API_KEY: "  " })).toEqual({});
  expect(provider({ GEMINI_API_KEY: "a" }).by).toBe("Gemini");
  expect(provider({ GEMINI_API_KEY: "a", ANTHROPIC_API_KEY: "b" }).by).toBe(
    "Claude",
  );
});
it("asks Gemini and still drops quotes the client never wrote", async () => {
  const f = answer(said({ answer: "40k", quotes: ["Budget 40k", "50k"] }));
  const past = [
    { role: "user", content: "hi" },
    { role: "assistant", content: "hello" },
  ];
  expect(await chat(ai, ["Budget 40k"], "", "Budget?", past)).toEqual({
    answer: "40k",
    quotes: ["Budget 40k"],
  });
  const [url, init] = f.mock.calls[0];
  expect(url).not.toContain("test-key");
  expect((init.headers as any)["x-goog-api-key"]).toBe("test-key");
  const sent = JSON.parse(init.body as string);
  expect(sent.contents.map((c: any) => c.role)).toEqual([
    "user",
    "model",
    "user",
  ]);
  expect(sent.systemInstruction.parts[0].text).toContain("You are Briefly");
  expect(sent.systemInstruction.parts[0].text).toContain(
    "write the complete message itself",
  );
  expect(sent.systemInstruction.parts[0].text).toContain(
    "in the language the client used",
  );
  expect(
    sent.generationConfig.responseFormat.text.schema.properties,
  ).toHaveProperty("answer");
});
it("sends a screenshot as a picture", async () => {
  const f = answer(said({ messages: [{ side: "left", text: "Need a logo" }] }));
  expect((await readImage(ai, "/9j/4AAQ")).messages).toHaveLength(1);
  const sent = JSON.parse(f.mock.calls[0][1].body as string);
  expect(sent.contents[0].parts[0].inlineData).toEqual({
    mimeType: "image/jpeg",
    data: "/9j/4AAQ",
  });
});
it("fails cleanly on limits, blocked, cut-off and malformed replies", async () => {
  const ask = () => chat(ai, [], "", "hi", []);
  answer({ error: { status: "RESOURCE_EXHAUSTED" } }, 429);
  await expect(ask()).rejects.toThrow("Gemini 429 RESOURCE_EXHAUSTED");
  answer({ promptFeedback: { blockReason: "SAFETY" } });
  await expect(ask()).rejects.toThrow("SAFETY");
  answer(said({ answer: "x", quotes: [] }, "MAX_TOKENS"));
  await expect(ask()).rejects.toThrow("MAX_TOKENS");
  answer(said({ wrong: true }));
  await expect(ask()).rejects.toThrow();
});
it("tries again, then a backup, when Gemini is busy, but not on a bad key", async () => {
  let calls: string[] = [];
  const reply = (busy: number, status: number) => {
    calls = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url.split("/models/")[1].split(":")[0]);
      return calls.length <= busy
        ? Response.json({ error: { status: "X" } }, { status })
        : Response.json(said({ answer: "ok", quotes: [] }));
    });
  };
  reply(1, 503);
  expect((await chat(ai, [], "", "hi", [])).answer).toBe("ok");
  expect(calls).toEqual(["gemini-3.5-flash-lite", "gemini-3.5-flash-lite"]);
  reply(2, 503);
  expect((await chat(ai, [], "", "hi", [])).answer).toBe("ok");
  expect(calls[2]).toBe("gemini-3.1-flash-lite");
  reply(9, 429);
  await expect(chat(ai, [], "", "hi", [])).rejects.toThrow("429");
  expect(calls).toHaveLength(3);
  reply(9, 403);
  await expect(chat(ai, [], "", "hi", [])).rejects.toThrow("403");
  expect(calls).toHaveLength(1);
});
