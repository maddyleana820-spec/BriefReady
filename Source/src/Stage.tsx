import { useEffect, useRef, useState } from "react";
import { RotateCcw, RotateCw } from "lucide-react";
import { shown, type Finding } from "./analyze";
import { Desk, FinishPicker, finishes, initialFinish } from "./Desk";
import { tabs, type Tab } from "./model";
import { nameFile } from "./room";
import { createStage } from "./scene";

const colors = ["#2456c9", "#323b49", "#0b7476", "#6540c4"];
const starters = ["Pages", "Features", "Budget", "Launch date", "Content"];
const isStill = () =>
  document.documentElement.hasAttribute("data-still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Stage({
  rows,
  tab,
  selected,
  filter,
  pick,
  projects = () => {},
  plain,
}: {
  rows: Finding[];
  tab: Tab;
  selected: number;
  filter: string;
  pick: (i: number) => void;
  projects?: () => void;
  /** Only the stack: no colour picker, and nothing instead without WebGL. */
  plain?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    stage = useRef<ReturnType<typeof createStage>>(),
    choose = useRef(pick);
  choose.current = pick;
  const [flat, fall] = useState(false),
    [finish, paint] = useState(initialFinish),
    [dark, shade] = useState(() =>
      document.documentElement.classList.contains("dark"),
    ),
    [ready, begin] = useState(false),
    [tip, hover] = useState({ id: -1, x: 0, y: 0 });
  useEffect(() => {
    if (flat || !host.current) return;
    let live = true;
    // Let the page appear first, then build the scene with its font loaded.
    const start = setTimeout(async () => {
      await document.fonts?.load("600 66px Onest").catch(() => {});
      if (!live || !host.current) return;
      try {
        stage.current = createStage(host.current, {
          hover: (id, x, y) =>
            hover((t) => (t.id < 0 && id < 0 ? t : { id, x, y })),
          pick: (i) => choose.current(i),
          lost: () => fall(true),
        });
        begin(true);
      } catch {
        fall(true); // No WebGL here: the drawn folder takes over.
      }
    }, 60);
    const theme = new MutationObserver(() =>
      shade(document.documentElement.classList.contains("dark")),
    );
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => {
      live = false;
      clearTimeout(start);
      theme.disconnect();
      stage.current?.dispose();
      stage.current = undefined;
      begin(false);
    };
  }, [flat]);
  const files = rows
    .map((r, id) => ({ id, label: r.label, status: r.status, r }))
    .filter((x) => !x.r.resolved);
  useEffect(() => {
    stage.current?.update({
      files: files.length
        ? files.map(({ id, status, r }) => ({ id, label: nameFile(r), status }))
        : starters.map((label, i) => ({
            id: -2 - i,
            label,
            status: "Missing" as const,
          })),
      tab: tabs.indexOf(tab),
      selected,
      filter,
      color: dark && finish === 1 ? "#666a75" : colors[finish],
      dark,
      still: isStill(),
    });
  }, [ready, rows, tab, selected, filter, finish, dark]);
  if (flat && plain) return null;
  if (flat) return <Desk tab={tab} open={projects} />;
  const over = tip.id >= 0 ? rows[tip.id] : undefined;
  const count = (s: string) => files.filter((f) => f.status === s).length;
  return (
    <div className="stage">
      <div
        className="stage-view"
        ref={host}
        role="img"
        aria-label={
          files.length
            ? `Your project as a stack of files: ${count("Confirmed")} confirmed, ${count("Unclear")} unclear, ${count("Missing")} not found. Scope audit lists the same findings.`
            : "An empty stack of files, waiting for a request."
        }
      />
      {over && (
        <div
          className="stage-tip"
          aria-hidden="true"
          style={{
            left: `clamp(0px, ${tip.x + 14}px, calc(100% - 250px))`,
            top: tip.y + 16,
          }}
        >
          <strong>
            {over.label}: {shown(over.status).toLowerCase()}
          </strong>
          {over.quote ? "“" + over.quote + "”" : over.question}
        </div>
      )}
      <div className="stage-bar">
        <button
          type="button"
          aria-label="Turn stack left"
          title="Turn left"
          onClick={() => stage.current?.turn(-0.6)}
        >
          <RotateCcw />
        </button>
        {!plain && (
          <FinishPicker
            value={finish}
            onSelect={paint}
            label="File colour"
            noun="files"
          />
        )}
        <button
          type="button"
          aria-label="Turn stack right"
          title="Turn right"
          onClick={() => stage.current?.turn(0.6)}
        >
          <RotateCw />
        </button>
      </div>
    </div>
  );
}
