/** Who runs the AI behind Briefly, and what they may do with the text. */
export type Maker = "Claude" | "Gemini";
export const terms: Record<Maker, string> = {
  Claude: "to Anthropic, which may keep it for 30 days.",
  Gemini:
    "to Google. On a free plan, Google may use it to improve its products and people may read it, so leave out private details.",
};
