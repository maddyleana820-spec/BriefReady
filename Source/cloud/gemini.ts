import { z } from "zod";
import type { AI } from "./ai.js";

// Fastest first. Google's free models are often overloaded, so a busy or slow
// one is skipped for the next. Together they stay under 30 seconds.
const models = [
  ["gemini-3.5-flash-lite", 10000],
  ["gemini-3.6-flash", 10000],
  ["gemini-3.8-flash", 8000],
] as const;
/** The key or the request is wrong, so another model would fail as well. */
class Refused extends Error {}
type Question<T> = {
  system: string;
  messages: Parameters<AI>[0]["messages"];
  schema: z.ZodType<T>;
};
type Reply = {
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { status?: string };
};

/** Google Gemini, from a Gemini API key. Undefined when there is none. */
export function gemini(
  env: Record<string, string | undefined>,
): AI | undefined {
  const key = env.GEMINI_API_KEY?.trim();
  if (!key) return;
  // GEMINI_API points at a stand-in, for tests.
  const base = env.GEMINI_API || "https://generativelanguage.googleapis.com";
  const ask = async <T>(
    model: string,
    wait: number,
    { system, messages, schema }: Question<T>,
  ): Promise<T> => {
    const res = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(wait),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: messages.map(({ role, content }) => ({
          role: role === "assistant" ? "model" : "user",
          parts:
            typeof content === "string"
              ? [{ text: content }]
              : content.map((x) =>
                  x.type === "text"
                    ? { text: x.text }
                    : {
                        inlineData: {
                          mimeType: x.source.media_type,
                          data: x.source.data,
                        },
                      },
                ),
        })),
        generationConfig: {
          maxOutputTokens: 8000, // includes the model's own thinking
          thinkingConfig: { thinkingLevel: "LOW" },
          responseFormat: {
            text: {
              mimeType: "APPLICATION_JSON",
              schema: z.toJSONSchema(schema),
            },
          },
        },
      }),
    });
    const out = (await res.json().catch(() => ({}))) as Reply;
    if (!res.ok)
      throw new ([400, 401, 403].includes(res.status) ? Refused : Error)(
        `Gemini ${res.status} ${out.error?.status || ""}`.trim(),
      );
    const [first] = out.candidates || [];
    if (first?.finishReason !== "STOP")
      throw Error(
        "Gemini stopped early: " +
          (first?.finishReason || out.promptFeedback?.blockReason),
      );
    const text = (first.content?.parts || [])
      .filter((x) => !x.thought)
      .map((x) => x.text || "")
      .join("");
    return schema.parse(JSON.parse(text));
  };
  const call = async <T>(q: Question<T>): Promise<T> => {
    let last: unknown;
    for (const [model, wait] of models)
      try {
        return await ask(model, wait, q);
      } catch (e) {
        if (e instanceof Refused) throw e;
        last = e;
        console.error(
          model + ": " + (e instanceof Error ? e.message : "failed"),
        );
      }
    throw last;
  };
  return call;
}
