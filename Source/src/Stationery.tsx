import {
  Check,
  LockKeyhole,
  ArrowDown,
  FilePlus2,
  FilePenLine,
  CircleHelp,
  History,
  TriangleAlert,
  FolderOpen,
  PieChart,
  Trash2,
  Plug,
} from "lucide-react";
import { useState } from "react";

const kinds: Record<string, string> = {
  Projects: "files",
  "Load sample": "files",
  "New review": "new",
  "Edit request": "write",
  "Rename project": "write",
  "Add client reply": "mail",
  Questions: "mail",
  Checklist: "tick",
  "Draft brief": "write",
  "Compare versions": "compare",
  "Version history": "clock",
  "Client approval": "seal",
  "Risks & conflicts": "flag",
  "Brief readiness": "gauge",
  "Clear data": "trash",
  "How it works": "guide",
  "Export review": "save",
  "Copy manually": "save",
  Account: "key",
  "Connect AI": "plug",
};
const glyphs: Record<string, typeof Check> = {
  files: FolderOpen,
  key: LockKeyhole,
  plug: Plug,
  new: FilePlus2,
  write: FilePenLine,
  clock: History,
  seal: Check,
  flag: TriangleAlert,
  gauge: PieChart,
  guide: CircleHelp,
  trash: Trash2,
  save: ArrowDown,
};

export function Stationery({ screen }: { screen: string }) {
  const kind = kinds[screen] || "guide";
  const Glyph = glyphs[kind];
  return (
    <span className={"prop prop-" + kind} aria-hidden="true">
      <span className="prop-back" />
      <span className="prop-page" />
      <span className="prop-face">
        {Glyph && <Glyph />}
        {kind === "tick" && (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
          >
            <path pathLength="1" d="M5 16l7 7L27 8" />
          </svg>
        )}
      </span>
    </span>
  );
}

export function MotionChoice() {
  const [reduced, set] = useState(
    document.documentElement.hasAttribute("data-still"),
  );
  return (
    <label className="motion-choice">
      <span>Reduce motion</span>
      <input
        type="checkbox"
        checked={reduced}
        onChange={(e) => {
          const next = e.currentTarget.checked;
          set(next);
          document.documentElement.toggleAttribute("data-still", next);
          try {
            localStorage.setItem("briefready.reduceMotion", String(next));
          } catch {}
        }}
      />
    </label>
  );
}
