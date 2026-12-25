import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { score, type Project } from "./projects";
import { priced, rupees, totals } from "./quote";
import { Stage } from "./Stage";
import { tabs } from "./model";

/** What had just happened when each version began. */
function event(p: Project, i: number) {
  if (!i) return "First message";
  const reason = p.versions[i - 1].reason;
  if (reason === "Approved brief") return "Changed after approval";
  if (reason === "Original request") return "Client reply added";
  if (reason === "Manual checkpoint") return "After your checkpoint";
  return reason.replace(/^Before /, "After ");
}
export function Timeline({ p }: { p: Project }) {
  const steps = [...p.versions, p];
  const [at, go] = useState(steps.length - 1),
    [playing, play] = useState(false);
  useEffect(() => {
    if (!playing) return;
    if (at >= steps.length - 1) return play(false);
    const t = setTimeout(() => go(at + 1), 1700);
    return () => clearTimeout(t);
  }, [playing, at]);
  if (steps.length < 2) return null;
  const v = steps[Math.min(at, steps.length - 1)],
    s = score(v.review);
  return (
    <section className="timeline" aria-label="Project timeline">
      <Stage
        rows={v.review.rows}
        tab={tabs[0]}
        selected={-1}
        filter="All"
        pick={() => {}}
        plain
      />
      <div className="timeline-now" aria-live="polite">
        <strong>{event(p, at)}</strong>
        <span>
          {s.value}% ready, {s.done} of {s.total} confirmed
          {priced(v.quote) &&
            `, quote ${rupees(totals(v.quote.items, v.quote.gst).total)}`}
          {v.approval && `, approved by ${v.approval.name}`}
        </span>
      </div>
      <div className="timeline-bar">
        <button
          type="button"
          className="btn"
          aria-label={playing ? "Pause" : "Play from the start"}
          onClick={() => {
            if (!playing && at >= steps.length - 1) go(0);
            play(!playing);
          }}
        >
          {playing ? <Pause /> : <Play />}
        </button>
        <input
          type="range"
          min={0}
          max={steps.length - 1}
          value={at}
          aria-label="Project version"
          aria-valuetext={`Version ${at + 1}: ${event(p, at)}`}
          onChange={(e) => {
            play(false);
            go(+e.target.value);
          }}
        />
        <span>
          v{at + 1} of {steps.length}
        </span>
      </div>
    </section>
  );
}
