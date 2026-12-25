// node benchmark/run.ts [path to another analyze.ts to compare]
import { english, hinglish, type Case } from "./cases.ts";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
type Row = { label: string; quote: string; status: string };
const target = process.argv[2] || "src/analyze.ts";
const { analyze } = await import(pathToFileURL(resolve(target)).href);
const scale: [RegExp, number][] = [
  [/lakh|lac|लाख/i, 1e5],
  [/crore|करोड़/i, 1e7],
  [/\d\s*k\b|thousand|haz|haj|हजार|हज़ार/i, 1e3],
];
const value = (q: string) =>
  Number(q.match(/\d+(?:,\d+)*(?:\.\d+)?/)![0].replace(/,/g, "")) *
  (scale.find(([re]) => re.test(q))?.[1] || 1);
function run(name: string, cases: Case[]) {
  let hit = 0,
    miss = 0,
    wrong = 0;
  const notes: string[] = [];
  for (const c of cases) {
    const rows: Row[] = analyze(c.text).filter(
      (r: Row) => r.status === "Confirmed",
    );
    const mark = (ok: boolean, bad: boolean, what: string) => {
      if (ok) hit++;
      else {
        if (bad) wrong++;
        else miss++;
        notes.push((bad ? "WRONG " : "MISS  ") + what + " <- " + c.text);
      }
    };
    const has = (q: string, ...labels: string[]) =>
      rows.some(
        (r) =>
          labels.includes(r.label) &&
          r.quote.toLowerCase().includes(q.toLowerCase()),
      );
    for (const d of c.d || [])
      mark(has(d, "Deliverable"), false, "deliverable " + d);
    for (const f of c.f || [])
      mark(
        has(f, "Feature", "Page scope", "Menu interaction"),
        false,
        "feature " + f,
      );
    for (const x of c.x || [])
      mark(
        !has(x, "Feature", "Deliverable", "Page scope"),
        true,
        "confirmed " + x,
      );
    const b = rows
      .filter((r) => r.label === "Budget")
      .map((r) => value(r.quote));
    if (c.b === null) mark(!b.length, true, "budget " + b);
    else mark(b.includes(c.b), b.length > 0, "budget " + c.b + " got " + b);
    const t = rows.filter((r) => r.label === "Timeline").map((r) => r.quote);
    if (c.t === null) mark(!t.length, true, "timeline " + t);
    else
      mark(
        t.some((q) => q.includes(c.t!)),
        t.length > 0,
        "timeline " + c.t + " got " + t,
      );
  }
  const total = hit + miss + wrong;
  console.log(
    `${name}: ${hit}/${total} checks correct (${Math.round((100 * hit) / total)}%), ${miss} missed, ${wrong} wrong, ${cases.length} messages`,
  );
  if (process.argv.includes("-v")) console.log(notes.join("\n"));
}
run("English", english);
run("Hinglish/Hindi", hinglish);
