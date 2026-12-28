import { z } from "zod";
import type { AI } from "./ai.js";

const model = "gemini-3.8-flash";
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
  return async ({ system, messages, schema }) => {
    const res = await fetch(`${base}/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: AbortSignal.timeout(28000),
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
      throw Error(`Gemini ${res.status} ${out.error?.status || ""}`.trim());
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
}
