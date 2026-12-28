// The try-it-now project. The server builds it from this file, so a demo link
// can only ever hold this request, this price and the visitor's own answers.
import { create, review } from "./projects.js";
import { packet } from "./packet.js";
import { extraText, extraTotal, type Quote } from "./quote.js";

export const maker = "Asha Web Studio";
export const request =
  "Hi! I run a gym in Pune. Need an app where members can book classes. Budget is 60k. Want something clean and modern.";
const quote: Quote = {
  items: [
    { text: "App", amount: 42000 },
    { text: "Class booking for members", amount: 18000 },
  ],
  gst: 0,
  plan: "Half now, half on delivery",
  payee: "",
  upi: "",
};
/** The client's page for the demo, after any replies so far. */
export function demo(replies: string[] = []) {
  const r = review([request, ...replies], "General", "Pune gym app");
  // Four questions are enough to try it in a minute.
  r.questions = r.questions.map((q, i) => ({ ...q, checked: i < 4 }));
  return packet({ ...create(r), quote });
}
const extra = {
  text: "Diet plan section",
  quote: "Also add a diet plan section.",
  amount: 8000,
  days: 4,
  gst: 0,
};
export const demoChange = () => ({
  id: "demo-change",
  doc: extraText("Pune gym app", extra),
  text: extra.text,
  total: extraTotal(extra),
  days: extra.days,
});
