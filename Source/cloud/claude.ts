import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { getVercelOidcToken } from "@vercel/oidc";
import type { AI } from "./ai.js";

/** Claude, from an Anthropic key or Vercel's AI Gateway. Undefined when neither is set up. */
export function claude(
  env: Record<string, string | undefined>,
): AI | undefined {
  const key = env.ANTHROPIC_API_KEY?.trim();
  if (!key && env.BRIEFREADY_AI !== "gateway") return;
  const limits = { timeout: 28000, maxRetries: 1 };
  return async ({ system, messages, schema }) => {
    const effort = "low" as const;
    const max_tokens = 8000; // includes the model's own thinking
    const done = key
      ? await new Anthropic({ apiKey: key, ...limits }).beta.messages.parse({
          model: "claude-opus-5-6",
          max_tokens,
          system,
          messages,
          output_config: { effort, format: betaZodOutputFormat(schema) },
          // A declined request is retried on another model by the API.
          betas: ["server-side-fallback-2026-07-01"],
          fallbacks: "default",
        })
      : await new Anthropic({
          // The site proves who it is with Vercel's short-lived token, not a stored key.
          apiKey: env.AI_GATEWAY_API_KEY || (await getVercelOidcToken()),
          baseURL: "https://ai-gateway.vercel.sh",
          ...limits,
        }).messages.parse({
          model: "anthropic/claude-opus-5.6",
          max_tokens,
          system,
          messages,
          output_config: { effort, format: zodOutputFormat(schema) },
        });
    if (done.stop_reason !== "end_turn" || !done.parsed_output)
      throw Error("AI stopped early: " + done.stop_reason);
    return done.parsed_output;
  };
}
