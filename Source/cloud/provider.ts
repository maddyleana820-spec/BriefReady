import type { AI } from "./ai.js";
import { claude } from "./claude.js";
import { gemini } from "./gemini.js";

/** The AI this site has a key for, and its name for the notice people see. */
export function provider(env: Record<string, string | undefined>): {
  ai?: AI;
  by?: "Claude" | "Gemini";
} {
  const first = claude(env);
  if (first) return { ai: first, by: "Claude" };
  const second = gemini(env);
  return second ? { ai: second, by: "Gemini" } : {};
}
