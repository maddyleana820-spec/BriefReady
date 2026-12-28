import { useEffect, useRef, useState } from "react";
import { AlignJustify, X } from "lucide-react";
import { FoldMark } from "./Desk";
import { MotionButton } from "./Motion";
import { tabs, type Tab } from "./model";

/** Full-screen menu. A native dialog keeps focus inside and closes on Escape. */
export function Menu({
  home,
  mail,
  counts,
  view,
  open,
}: {
  /** Undefined when already there. */
  home?: () => void;
  /** Gmail is set up on this site. */
  mail: boolean;
  /** Undefined when there is no request to review yet. */
  counts?: Record<Tab, string>;
  view: (tab: Tab) => void;
  open: (screen: string) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, show] = useState(false);
  useEffect(() => {
    if (shown) ref.current?.showModal();
  }, [shown]);
  const go = (act: () => void) => {
    ref.current?.close();
    act();
  };
  const items: [string, string, () => void][] = [
    ...(home
      ? [["Home", "All projects", home] as [string, string, () => void]]
      : []),
    ...(counts
      ? tabs.map((t): [string, string, () => void] => [
          t,
          counts[t],
          () => view(t),
        ])
      : []),
    ["Projects", "Switch or compare briefs", () => open("Projects")],
    ["Ask Briefly", "Your brief assistant", () => open("Ask Briefly")],
    ...(mail
      ? [
          [
            "Connect Gmail",
            "Turn a client’s email into a brief",
            () => open("Connect Gmail"),
          ] as [string, string, () => void],
        ]
      : []),
    ["How it works", "Tips, accuracy and licenses", () => open("How it works")],
  ];
  return (
    <>
      <button
        className="menu-btn"
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={() => show(true)}
      >
        <AlignJustify />
        <span>Menu</span>
      </button>
      {shown && (
        <dialog
          ref={ref}
          className="nav-menu"
          aria-label="Menu"
          onClose={() => show(false)}
        >
          <div className="menu-top">
            <div className="brand">
              <FoldMark />
              BriefReady
            </div>
            <div className="menu-tools">
              <MotionButton label />
              <button onClick={() => ref.current?.close()}>
                <X />
                Close
              </button>
            </div>
          </div>
          <ul>
            {items.map(([name, note, act], i) => (
              <li key={name} style={{ animationDelay: i * 45 + 80 + "ms" }}>
                <button onClick={() => go(act)}>
                  {name}
                  <small>{note}</small>
                </button>
              </li>
            ))}
          </ul>
          <div className="menu-end">
            <span>Tech Solverzz</span>
            <button onClick={() => go(() => open("New review"))}>
              Start a new review
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
