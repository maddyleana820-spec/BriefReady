// What a client link holds. Used by the browser, and by the server for the demo.
import type { Finding, Status } from "./analyze.js";
import { nameOf, type Project } from "./projects.js";
import { paper, priced, type Quote } from "./quote.js";

export type File = { label: string; status: Status; q: number };
export type Packet = {
  title: string;
  brief: string;
  questions: string[];
  files: File[];
  quote: Quote | null;
};
export const asks = (r: Finding) =>
  r.question || "Could you clarify “" + r.quote + "”?";
/** Several findings can be features, so those show what the client asked for. */
export const nameFile = (r: Finding) =>
  ["Feature", "Deliverable"].includes(r.label) && r.quote
    ? r.quote[0].toUpperCase() + r.quote.slice(1)
    : r.label;
export function packet(p: Project): Packet {
  const questions = p.review.questions
    .filter((q) => q.checked && q.text.trim())
    .slice(0, 30)
    .map((q) => q.text.trim());
  return {
    title: nameOf(p.review),
    brief: paper(p),
    questions,
    files: p.review.rows
      .filter((r) => !r.resolved)
      .slice(0, 120)
      .map((r) => ({
        label: nameFile(r).slice(0, 400),
        status: r.status,
        q: r.status === "Confirmed" ? -1 : questions.indexOf(asks(r)),
      })),
    quote: priced(p.quote) ? p.quote : null,
  };
}
