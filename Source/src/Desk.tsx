import { useState, useRef, type CSSProperties, type PointerEvent } from "react";
import { tabs, type Tab } from "./model";

export function FoldMark() {
  return (
    <svg
      className="fold-mark"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path d="M2 11 19 3l18 8-17 8z" fill="#ff7139" />
      <path d="M2 11v9l18 8 17-8v-9l-17 8z" fill="#ef4d19" />
      <path d="M2 23v6l18 8 17-8v-6l-17 8z" fill="#fc6127" />
      <path d="M20 19v9l17-8v-9zm0 12v6l17-8v-6z" fill="#ba3611" />
      <path d="m11 7 18 8" stroke="#fff2d3" strokeWidth="2.5" />
    </svg>
  );
}

function Clip() {
  return (
    <svg
      className="paperclip"
      viewBox="0 0 44 95"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wire" x1="0" x2="1" y1="0" y2=".24">
          <stop stopColor="#585955" />
          <stop offset=".12" stopColor="#e5e7e5" />
          <stop offset=".28" stopColor="#95979b" />
          <stop offset=".45" stopColor="#fcfcff" />
          <stop offset=".58" stopColor="#898988" />
          <stop offset=".77" stopColor="#eee" />
          <stop offset=".9" stopColor="#76726c" />
          <stop offset="1" stopColor="#fafafa" />
        </linearGradient>
        <path
          id="clip-path"
          d="M7 18v-1a15 15 0 0 1 30 0v52a13 13 0 0 1-26 0V33a8 8 0 0 1 16 0v30"
        />
      </defs>
      <g strokeLinecap="round">
        <use href="#clip-path" stroke="#545451" strokeWidth="4.5" />
        <use href="#clip-path" stroke="url(#wire)" strokeWidth="3.3" />
        <use
          href="#clip-path"
          transform="translate(-.55 -.75)"
          stroke="#ffffffbb"
          strokeWidth=".75"
        />
      </g>
    </svg>
  );
}

export const finishes = ["Glacier", "Graphite", "Lagoon", "Iris"] as const;
export function initialFinish() {
  try {
    const value = Number(localStorage.getItem("briefready.finish") ?? 1);
    if (Number.isInteger(value) && value >= 0 && value < finishes.length)
      return value;
  } catch {}
  return 1;
}
export function FinishPicker({
  value,
  onSelect,
  label = "Folder finish",
  noun = "folder",
}: {
  value: number;
  onSelect: (i: number) => void;
  label?: string;
  noun?: string;
}) {
  return (
    <div className="finish-picker" role="group" aria-label={label}>
      {finishes.map((name, i) => (
        <button
          type="button"
          key={name}
          data-finish={name}
          aria-label={name + " " + noun}
          title={name}
          aria-pressed={value === i}
          onClick={() => {
            onSelect(i);
            try {
              localStorage.setItem("briefready.finish", String(i));
            } catch {}
          }}
        />
      ))}
    </div>
  );
}
/** Physical file layers share a perspective. The moving cover pivots on its lower fold. */
export function Desk({ tab, open }: { tab: Tab; open: () => void }) {
  const [finish, setFinish] = useState(initialFinish);
  const stage = useRef<HTMLButtonElement>(null);
  function tilt(e: PointerEvent<HTMLButtonElement>) {
    if (
      e.pointerType === "touch" ||
      document.documentElement.hasAttribute("data-still") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const el = stage.current!;
    const b = el.getBoundingClientRect();
    const x = (e.clientX - b.left) / b.width - 0.5;
    const y = (e.clientY - b.top) / b.height - 0.5;
    el.style.setProperty("--yaw", x * 54 + "deg");
    el.style.setProperty("--pitch", -y * 33 + "deg");
    el.style.setProperty("--light", Math.round(28 + x * 90) + "%");
  }
  function settle() {
    const el = stage.current!;
    for (const name of ["--yaw", "--pitch", "--light"])
      el.style.removeProperty(name);
  }
  const index = tabs.indexOf(tab);
  return (
    <div className="model" data-finish={finishes[finish]}>
      <button
        ref={stage}
        type="button"
        className="desk"
        onClick={open}
        aria-label="Open project folder"
        title="Open projects"
        onPointerMove={tilt}
        onPointerLeave={settle}
        onPointerCancel={settle}
      >
        <span className="studio" aria-hidden="true">
          <span className="desk-shadow" />
          <span key={tab + "-" + finish} className="folio">
            <span className="folder-back">
              <span>BR / 0{index + 1}</span>
            </span>
            <span className="page page-a" />
            <span className="page page-b" />
            <span className="page page-c" />
            <span key={tab} className="page page-d">
              <span className="doc-heading">
                <FoldMark />
                {tab}
                <span>0{index + 1}</span>
              </span>
              <span className="doc-type" />
            </span>
            <span className="folder-front">
              <span className="cover-stock" />
              <span className="spine" />
              <span className="sticker">
                <span className="barcode" />
                BRF — 0{index + 1}
              </span>
              <span className="press-mark">
                <FoldMark />
              </span>
              <Clip />
            </span>
          </span>
        </span>
      </button>
      <FinishPicker value={finish} onSelect={setFinish} />
    </div>
  );
}

export function TabRule({ index }: { index: number }) {
  return (
    <span
      className="tab-rule"
      aria-hidden="true"
      style={{ "--current": index } as CSSProperties}
    />
  );
}
