import { useEffect, useRef, useState } from "react";
import { AlignJustify, X } from "lucide-react";
import { FoldMark } from "./Desk";
import { kit } from "./business";
import { tryIt } from "./Home";
import { MotionButton } from "./Motion";
import { tabs, type Tab } from "./model";

type Item = [name: string, note: string, act: () => void];

/** Full-screen menu. A native dialog keeps focus inside and closes on Escape. */
export function Menu({
  home,
  mail,
  counts,
  project,
  view,
  open,
}: {
  /** Undefined when already there. */
  home?: () => void;
  /** Gmail is set up on this site. */
  mail: boolean;
  /** Undefined when there is no request to review yet. */
  counts?: Record<Tab, string>;
  /** The open project’s name. Its tools are hidden without a request. */
  project?: string;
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
  const tool = (name: string, note: string): Item => [
    name,
    note,
    () => open(name),
  ];
  const groups: [string, Item[]][] = [
    [
      "",
      [
        ...(home ? [["Home", "All projects", home] as Item] : []),
        ...(counts ? tabs.map((t): Item => [t, counts[t], () => view(t)]) : []),
        tool("New review", "Paste, speak or import a client’s message"),
        tool("Projects", "Switch or compare briefs"),
        tool("Ask Briefly", "Your brief assistant"),
        ...(mail
          ? [tool("Connect Gmail", "Turn a client’s email into a brief")]
          : []),
        ["Try the demo", "See the freelancer and client sides", tryIt],
      ],
    ],
    ["Business tools", kit.map(([name, note]) => tool(name, note))],
    ...(project
      ? [
          [
            "For " + project,
            [
              tool("Add client reply", "Save what the client said next"),
              tool("Quote", "Price the work, GST and payments"),
              tool("Client approval", "Send one private link"),
              tool("Risks & conflicts", "Problems to settle first"),
              tool("Compare versions", "See what the client changed"),
              tool("Version history", "Bring back an older draft"),
              tool("Brief readiness", "What is still missing"),
              tool("Export review", "Copy, download or share"),
            ],
          ] as [string, Item[]],
        ]
      : []),
    [
      "About BriefReady",
      [
        tool("How it works", "Tips and licenses"),
        tool("How accurate it is", "Test results, with every mistake"),
      ],
    ],
  ];
  let n = 0;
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
          <div className="menu-list">
            {groups.map(([title, items]) => (
              <section key={title} aria-label={title || "Main"}>
                {title && <h2>{title}</h2>}
                <ul>
                  {items.map(([name, note, act]) => (
                    <li
                      key={name}
                      style={{
                        animationDelay: Math.min(n++, 9) * 45 + 80 + "ms",
                      }}
                    >
                      <button onClick={() => go(act)}>
                        {name}
                        <small>{note}</small>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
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
