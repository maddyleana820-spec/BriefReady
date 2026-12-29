import { scenario } from "./projects";
import {
  migrate,
  create,
  revise,
  review,
  report,
  nameOf,
  wanted,
  type Preset,
  type Book,
  type Project,
} from "./projects";
import {
  Toolbar,
  ToolBody,
  Presets,
  Dashboard,
  tools,
  PDFButton,
} from "./Tools";
import {
  Account,
  ApiError,
  api,
  current,
  hosted,
  type Session,
} from "./Account";
import { ClientPage, clientToken } from "./Client";
import { merge, parseChat, senders } from "./transfer";
import { Intro, canPlayIntro } from "./Intro";
import { Mouse } from "./Mouse";
import { Watermark } from "./Watermark";
import { Demo } from "./TryIt";
import { Accuracy } from "./Accuracy";
import { Cursor } from "./Cursor";
import { FoldMark, TabRule } from "./Desk";
import { Chat } from "./Chat";
import { Voice } from "./Voice";
import { addFinding } from "./helper";
import { extraTotal, priced, rupees, stages } from "./quote";
import { here, useRoom, withLive } from "./room";
import { AskButton, Connect } from "./Connect";
import { Stationery } from "./Stationery";
import { MotionButton } from "./Motion";
import { Gmail, useGmail } from "./Gmail";
import { BusinessTool, isBusiness, ProjectKit } from "./BusinessTools";
import { sampleId, sampleJob } from "./business";
import { Home, toToolkit } from "./Home";
import { Menu } from "./Menu";
import { Theme } from "./Theme";
import { Share, ChatImport, Backup } from "./Share";
import licenses from "../THIRD-PARTY.txt?raw";
import { useState, useEffect, useRef, Fragment, useCallback } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  ClipboardCheck,
  HardDrive,
  Copy,
  Download,
  FileText,
  Layers,
  Link2,
  LockKeyhole,
  Ban,
  Eye,
  EyeOff,
  Reply,
  MessagesSquare,
  MinusCircle,
  PenLine,
  Plus,
  ScanText,
  ArrowDown,
  Trash2,
  Undo2,
  X,
  ListFilter,
} from "lucide-react";
import { samples, shown, statuses } from "./analyze";
import {
  build,
  format,
  tabs,
  tones,
  type Review,
  type Tab,
  type Line,
} from "./model";

import "./styles.css";
try {
  if (localStorage.getItem("briefready.reduceMotion") === "true")
    document.documentElement.setAttribute("data-still", "");
} catch {}
import { Stage } from "./Stage";
const icons = [ScanText, FileText, ClipboardCheck, MessagesSquare];
const badges = {
  Confirmed: CheckCircle2,
  Unclear: CircleHelp,
  Missing: MinusCircle,
};
const storage = "briefready.workspace.2";
const blank = () => build([]);
function restore(): Review {
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(storage);
    if (saved) return JSON.parse(saved);
  } catch {
    // Keep unreadable work instead of saving over it.
    try {
      if (saved) localStorage.setItem(storage + ".damaged", saved);
    } catch {}
  }
  return build([Object.values(samples)[0]]);
}
function App({ session }: { session: Session }) {
  const [opening, setOpening] = useState(canPlayIntro);
  const google = useGmail();
  const finishIntro = useCallback(() => setOpening(false), []);
  const [book, store] = useState<Book>(() => {
    if (!session.name || !hosted)
      return migrate(session.name ? session.review : restore());
    // A new device opens the project edited last.
    const projects = session.review ? migrate(session.review).projects : [];
    const last = [...projects].sort((a, b) => b.time - a.time)[0];
    return { active: last?.id || "", projects };
  });
  const taken = useRef("");
  const [previous, undo] = useState<Project | null>(null);
  const [preset, choose] = useState<Preset>("General");
  const [title, rename] = useState("");
  // A pasted chat the user chose to keep whole, names and all.
  const [whole, setWhole] = useState("");
  const p = book.projects.find((x) => x.id === book.active) || create(blank());
  const s = p.review;
  const payload = { messages: s.messages, library: book };
  function put(next: Project) {
    store({
      active: next.id,
      projects: [
        next,
        ...book.projects.filter(
          (x) => x.id !== next.id && x.review.messages.length,
        ),
      ],
    });
  }
  function set(next: Review) {
    undo(null);
    put(revise(p, next));
  }
  // The address keeps the page, so Back, reload and bookmarks work.
  const [home, land] = useState(() => location.hash !== "#project");
  useEffect(() => {
    const sync = () => land(location.hash !== "#project");
    addEventListener("hashchange", sync);
    return () => removeEventListener("hashchange", sync);
  }, []);
  function visit(page: "home" | "project") {
    location.hash = page;
    land(page === "home");
    document.getElementById("screen-scroll")?.scrollTo({ top: 0 });
  }
  function change(next: Book) {
    if (
      action === tools[0] &&
      next.projects.length === book.projects.length &&
      next.active
    )
      visit("project");
    store(next);
    undo(null);
    switchTab(tabs[0]);
    dialog("");
    write("");
    document.getElementById("screen-scroll")?.scrollTo({ top: 0 });
  }
  function commit(next: Project) {
    visit("project");
    put(next);
    undo(null);
    switchTab(tabs[0]);
    dialog("");
    write("");
    toast(next.approval ? "Approval recorded" : "Version saved");
  }
  const [annotated, setAnnotated] = useState(false);
  const [tab, view] = useState<Tab>(tabs[0]),
    [filter, select] = useState("All");
  const [asking, ask] = useState(false);
  const [action, dialog] = useState(""),
    [text, write] = useState(""),
    [tone, style] = useState(tones[0]);
  const [local, saved] = useState(true),
    [note, toast] = useState(""),
    [selected, pick] = useState(-1);
  const ref = useRef<HTMLDialogElement>(null);
  const raw = s.messages.join("\n\n"),
    sample = Object.keys(samples).find(
      (_, i) => Object.values(samples)[i] === s.messages[0],
    );
  const active = s.rows.filter((r) => !r.resolved),
    open = active.filter((r) => r.status !== "Confirmed");
  const total = active.length;
  const unwanted = s.rows
    .map((r, i) => ({ quote: r.quote, i, out: r.out }))
    .filter(
      (r, n, all) =>
        r.out &&
        all.findIndex(
          (x) => x.out && x.quote.toLowerCase() === r.quote.toLowerCase(),
        ) === n,
    );
  // After approval, the advance comes before the work.
  const [advance] = p.approval && priced(p.quote) ? stages(p.quote) : [];
  const owed =
    advance?.name === "To start" &&
    !p.paid?.some((x) => x.name === advance.name)
      ? advance.amount
      : 0;
  const alerts = report(p);
  const project = nameOf(s);
  const selectedQuestions = s.questions.filter(
    (q) => q.checked && q.text.trim(),
  ).length;
  const saving = useRef(Promise.resolve());
  const cloud = hosted && !!session.name;
  // The client's page and this project share one live record.
  const { room, error: problem } = useRoom(p.share?.token, cloud);
  const rows = withLive(s.rows, room, p.share?.applied);
  useEffect(() => {
    const news = p.extras?.flatMap((x) => {
      const d = room?.changes.find((c) => c.id === x.id)?.decision;
      return d && !x.decision ? [{ ...x, decision: d }] : [];
    });
    const signed = p.signoffs?.flatMap((x) => {
      const d = room?.changes.find((c) => c.id === x.id)?.decision;
      return d && !x.decision ? [{ ...x, decision: d }] : [];
    });
    if (!news?.length && !signed?.length) return;
    put({
      ...p,
      time: Date.now(),
      extras: p.extras?.map((x) => news?.find((n) => n.id === x.id) || x),
      signoffs: p.signoffs?.map((x) => signed?.find((n) => n.id === x.id) || x),
    });
    if (!news?.length) {
      toast(
        signed![0].decision.ok
          ? "The client signed off the work"
          : "The client says something is missing",
      );
      return;
    }
    const [x] = news;
    toast(
      `${x.text}: ${rupees(extraTotal(x))} ${x.decision.ok ? "approved" : "declined"}`,
    );
  }, [room]);
  const rev = useRef(session.rev || 0);
  const latest = useRef(book);
  latest.current = book;
  // What the server holds, so a change pulled from it is not saved back.
  const synced = useRef(
    session.review ? JSON.stringify(migrate(session.review).projects) : "",
  );
  function receive(remote: Review & { library?: Book }) {
    const incoming = migrate(remote);
    const clean = JSON.stringify(latest.current.projects) === synced.current;
    const next = clean
      ? {
          projects: incoming.projects,
          active: incoming.projects.some((x) => x.id === latest.current.active)
            ? latest.current.active
            : incoming.active,
        }
      : merge(latest.current, incoming);
    synced.current = JSON.stringify(incoming.projects);
    store(next);
    undo(null);
  }
  async function upload() {
    if (!cloud) {
      await api("save", { name: session.name, review: payload });
      return;
    }
    let library = book;
    for (let tries = 0; ; tries++) {
      try {
        const done = await api("save", {
          name: session.name,
          rev: rev.current,
          review: { messages: [], library },
        });
        rev.current = done.rev!;
        synced.current = JSON.stringify(library.projects);
        if (library !== book) store((now) => merge(now, library));
        return;
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 409 || tries > 3) throw e;
        const remote = await api("pull", { rev: rev.current });
        rev.current = remote.rev!;
        if (remote.review) library = merge(library, migrate(remote.review));
      }
    }
  }
  useEffect(() => {
    if (!cloud) return;
    let busy = false;
    const pull = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        await saving.current.catch(() => {});
        const seen = rev.current;
        const remote = await api("pull", { rev: seen });
        if (remote.review && rev.current === seen) {
          rev.current = remote.rev!;
          receive(remote.review);
        }
      } catch {
      } finally {
        busy = false;
      }
    };
    const id = setInterval(pull, 6000);
    document.addEventListener("visibilitychange", pull);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", pull);
    };
  }, []);
  const [writing, setWriting] = useState(false);
  function flush() {
    if (!session.name) return Promise.resolve();
    setWriting(true);
    const job = saving.current.catch(() => {}).then(upload);
    saving.current = job;
    job.then(
      () => {
        if (saving.current === job) {
          saved(true);
          setWriting(false);
        }
      },
      () => {
        if (saving.current === job) {
          saved(false);
          setWriting(false);
        }
      },
    );
    return job;
  }
  useEffect(() => {
    if (session.name) {
      if (cloud && JSON.stringify(book.projects) === synced.current) return;
      setWriting(true);
      const id = setTimeout(() => {
        void flush();
      }, 180);
      return () => clearTimeout(id);
    }
    try {
      // Another tab's save is taken over as it is, so it is not written back.
      if (JSON.stringify(book.projects) !== taken.current)
        localStorage.setItem(storage, JSON.stringify(payload));
      saved(true);
    } catch {
      saved(false);
    }
  }, [book]);
  // Two tabs share one saved library: take over what the other tab saves.
  useEffect(() => {
    if (session.name) return;
    const follow = (e: StorageEvent) => {
      if (e.key !== storage || !e.newValue) return;
      try {
        const { projects } = migrate(JSON.parse(e.newValue));
        taken.current = JSON.stringify(projects);
        store((b) => ({
          active: projects.some((x) => x.id === b.active)
            ? b.active
            : projects[0]?.id || "",
          projects,
        }));
      } catch {}
    };
    addEventListener("storage", follow);
    return () => removeEventListener("storage", follow);
  }, []);
  useEffect(() => {
    if (location.hash === "#connect") {
      history.replaceState(null, "", location.pathname);
      start("Use in AI apps");
    }
    const look = (e: globalThis.PointerEvent) => {
      if (e.pointerType === "touch") return;
      const { style } = document.documentElement;
      style.setProperty("--look-x", (e.clientX / innerWidth - 0.5).toFixed(3));
      style.setProperty("--look-y", (e.clientY / innerHeight - 0.5).toFixed(3));
    };
    addEventListener("pointermove", look, { passive: true });
    return () => removeEventListener("pointermove", look);
  }, []);
  useEffect(() => {
    if (action) ref.current?.showModal();
    else ref.current?.close();
  }, [action]);
  useEffect(() => {
    const t = setTimeout(() => toast(""), 3400);
    return () => clearTimeout(t);
  }, [note]);
  function switchTab(t: Tab) {
    view(t);
    pick(-1);
    select("All");
  }
  function load(next: Review) {
    if (!next.messages.length) {
      change({ active: "", projects: [] });
      return;
    }
    visit("project");
    const fresh = action === "New review" || action === "Load sample";
    undo(!fresh && raw ? p : null);
    if (fresh) {
      put(create(next, action === "Load sample" ? "General" : preset));
    } else {
      next.title = s.title;
      put(
        revise(
          p,
          next,
          action === "Add client reply"
            ? "Before client reply"
            : action === "Edit request"
              ? "Before request edit"
              : "Before status change",
        ),
      );
    }
    switchTab(tabs[0]);
    dialog("");
    write("");
    document.getElementById("screen-scroll")?.scrollTo({ top: 0 });
  }
  function submit() {
    if (!text.trim()) return;
    const reply = action === "Add client reply";
    const next = review(
      reply ? [...s.messages, text] : [text],
      action === "New review" ? preset : p.preset,
      action === "New review" ? title.trim() : s.title,
      action === "New review" ? [] : s.rows,
    );
    if (reply || action === "Edit request") next.title = s.title;
    load(next);
    toast(
      reply
        ? "Reply reviewed · " +
            open.length +
            " → " +
            next.rows.filter((r) => !r.resolved && r.status !== "Confirmed")
              .length +
            " open points"
        : (["Confirmed", "Unclear", "Missing"] as const)
            .map(
              (k) =>
                next.rows.filter((r) => !r.resolved && r.status === k).length +
                " " +
                shown(k).toLowerCase(),
            )
            .join(", "),
    );
  }
  const mixed = senders(parseChat(text)).length > 1 && whole !== text;
  /** Change what counts as work, after a warning when edits would be lost. */
  function settle(next: Review, done: string) {
    if (
      s.dirty &&
      !confirm(
        "Rebuild the outputs and replace manual edits? You can undo this change.",
      )
    )
      return false;
    load(next);
    toast(done);
    return true;
  }
  const mark = (
    test: (i: number) => boolean,
    status: "Confirmed" | "Unclear",
  ) =>
    build(
      s.messages,
      s.rows.map((x, j) => (test(j) ? { ...x, status } : x)),
    );
  function start(title: string, v = "") {
    if (title === "Ask Briefly") return ask(true);
    if (title === "New review") {
      choose("General");
      rename("");
    }
    write(v);
    dialog(title);
  }
  function showTools() {
    if (!home) visit("home");
    requestAnimationFrame(() => requestAnimationFrame(toToolkit));
  }
  function locate(i: number, reverse = false) {
    if (reverse) {
      view(tabs[0]);
      select("All");
    }
    pick(i);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById((reverse ? "row" : "cite") + i);
        if (!el) return;
        const { top, bottom } = el.getBoundingClientRect();
        if (
          top < 84 ||
          bottom > innerHeight ||
          el.closest(".original")?.scrollHeight! > 350
        )
          el.scrollIntoView({
            block: reverse ? "center" : "nearest",
            behavior:
              document.documentElement.hasAttribute("data-still") ||
              matchMedia("(prefers-reduced-motion:reduce)").matches
                ? "instant"
                : "smooth",
          });
      }),
    );
  }
  function output(t?: Tab) {
    const value = format(s, tone, t);
    return (
      <>
        <div className="output-actions flex gap-2 flex-wrap items-center my-4">
          <select
            aria-label="Format"
            className="btn mr-auto"
            value={tone}
            onChange={(e) => style(e.target.value)}
          >
            {tones.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
          <button
            className="btn"
            disabled={!value}
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob([value], { type: "text/plain" }),
              );
              a.download =
                "BriefReady-" +
                (t || "Review") +
                (tone === tones[2] ? ".md" : ".txt");
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 2000);
            }}
          >
            <Download />
            Download
          </button>
          <button
            className="btn blue"
            disabled={!value}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(value);
                dialog("");
                toast("Copied to clipboard");
              } catch {
                start("Copy manually", value);
              }
            }}
          >
            <Copy />
            Copy{!t ? " all" : ""}
          </button>
          <Share
            text={value}
            subject={"Project brief: " + project}
            say={toast}
          />
        </div>
        {!t && <pre>{value}</pre>}
      </>
    );
  }
  function original(message: string, n: number) {
    const offset = s.messages.slice(0, n).reduce((a, v) => a + v.length + 2, 0);
    let pos = 0;
    return (
      <div key={n}>
        {n > 0 && <h4>Client reply {n}</h4>}
        {s.rows
          .map((r, i) => ({ ...r, i }))
          .filter(
            (r) => r.quote && r.a >= offset && r.a < offset + message.length,
          )
          .sort((a, b) => a.a - b.a)
          .map((r) => {
            const before = message.slice(pos, r.a - offset);
            pos = r.b - offset;
            return (
              <Fragment key={r.i}>
                {before}
                <span
                  role="button"
                  tabIndex={0}
                  title={r.status + " · " + r.label}
                  aria-description={r.status + " · " + r.label}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      if (!e.repeat) locate(r.i, true);
                    }
                  }}
                  id={"cite" + r.i}
                  className={
                    "cite " + r.status + (r.i === selected ? " pulse" : "")
                  }
                  onClick={() => locate(r.i, true)}
                >
                  {r.quote}
                </span>
              </Fragment>
            );
          })}
        {message.slice(pos)}
      </div>
    );
  }
  function editor(isQ: boolean) {
    const key = isQ ? "questions" : "list";
    const items = s[key];
    function update(next: Line[]) {
      set({ ...s, [key]: next, dirty: true });
    }
    return (
      <>
        <p className="hint">
          {isQ
            ? "P1 before quoting · P2 before kickoff · P3 before launch. Only checked questions are exported."
            : "Verify unresolved items before starting."}
        </p>
        {!isQ && (
          <div className="tasks-track" aria-hidden="true">
            <i
              style={{
                transform:
                  "scaleX(" +
                  items.filter((x) => x.checked).length /
                    Math.max(1, items.length) +
                  ")",
              }}
            />
          </div>
        )}
        {items.map((x, i) => {
          const change = (patch: Partial<Line>) =>
            update(items.map((y, j) => (i === j ? { ...y, ...patch } : y)));
          return (
            <div className="line" key={i}>
              <input
                aria-label={"Toggle item " + (i + 1)}
                type="checkbox"
                checked={x.checked}
                onChange={() => change({ checked: !x.checked })}
              />
              {isQ && (
                <select
                  aria-label="Priority"
                  value={x.p}
                  onChange={(e) => change({ p: Number(e.target.value) })}
                >
                  {[1, 2, 3].map((p) => (
                    <option key={p} value={p}>
                      P{p}
                    </option>
                  ))}
                </select>
              )}
              <textarea
                aria-label={"Item " + (i + 1)}
                className={
                  x.checked && !isQ ? "line-through text-slate-500" : ""
                }
                rows={2}
                value={x.text}
                onChange={(e) => change({ text: e.target.value })}
              />
              <button
                aria-label="Remove item"
                onClick={() => update(items.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </button>
            </div>
          );
        })}
        <button
          className="btn mt-4"
          onClick={() => update([...items, { text: "", checked: isQ, p: 2 }])}
        >
          <Plus />
          Add {isQ ? "question" : "item"}
        </button>
      </>
    );
  }
  function showReview() {
    const still =
      document.documentElement.hasAttribute("data-still") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches;
    requestAnimationFrame(() => {
      const el = document.getElementById("review");
      el?.scrollIntoView({
        block: "start",
        behavior: still ? "instant" : "smooth",
      });
      el?.focus({ preventScroll: true });
    });
  }
  const audit = (
    <>
      <div className="stats">
        {statuses.map((k) => {
          const Icon = badges[k];
          const count = active.filter((r) => r.status === k).length;
          return (
            <button
              key={k}
              aria-pressed={filter === k}
              className={"stat " + k}
              onClick={() => {
                select(filter === k ? "All" : k);
                pick(-1);
              }}
            >
              <Icon />
              <span key={count}>{count}</span>
              <b>{shown(k)}</b>
              <i aria-hidden="true">
                <i
                  style={{
                    transform: "scaleX(" + count / Math.max(1, total) + ")",
                  }}
                />
              </i>
            </button>
          );
        })}
      </div>
      {(alerts.additions.length > 0 || alerts.conflicts.length > 0) && (
        <button className="warning" onClick={() => start(tools[2])}>
          {alerts.additions.length} possible scope additions ·{" "}
          {alerts.conflicts.length} possible conflicts <ArrowRight size={16} />
        </button>
      )}
      <div className="row my-5">
        <h3>
          {filter === "All" ? "All findings" : shown(filter) + " findings"}{" "}
          <small>
            {filter === "All"
              ? total
              : active.filter((r) => r.status === filter).length}
          </small>
        </h3>
        <label className="filter">
          <ListFilter size={16} />
          <select
            aria-label="Filter findings"
            value={filter}
            onChange={(e) => select(e.target.value)}
          >
            {["All", ...statuses].map((k) => (
              <option key={k} value={k}>
                {k === "All" ? "All statuses" : shown(k)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div key={filter} className="findings">
        {s.rows.map((r, i) => {
          if (r.resolved || (filter !== "All" && filter !== r.status))
            return null;
          const Icon = badges[r.status];
          return (
            <div
              id={"row" + i}
              key={i}
              className={
                "finding " + r.status + (selected === i ? " chosen" : "")
              }
              style={{ animationDelay: Math.min(i, 6) * 40 + "ms" }}
            >
              <button
                className="w-full flex items-center text-left gap-3"
                aria-expanded={selected === i}
                onClick={() =>
                  selected === i
                    ? pick(-1)
                    : // Side by side, also show the quote. Stacked, stay put.
                      innerWidth > 900
                      ? locate(i)
                      : pick(i)
                }
              >
                <Icon className="status" />
                <span className="grow min-w-0">
                  <strong>{r.label}</strong>
                  <span className="quote">
                    {r.quote ? "“" + r.quote + "”" : r.question}
                  </span>
                </span>
                <b className="tag">{shown(r.status)}</b>
                <ChevronRight className="chev" />
              </button>
              {selected === i && (
                <div className="detail">
                  <p>
                    {r.status === "Confirmed"
                      ? "This phrase is included in the draft. Check the surrounding words before sharing."
                      : r.question || "Verify this detail with the client."}
                  </p>
                  {r.quote ? (
                    <div className="flex gap-4 flex-wrap mt-3">
                      <button onClick={() => locate(i)}>
                        <Link2 />
                        Locate quote
                      </button>
                      <button
                        onClick={() =>
                          settle(
                            mark(
                              (j) => j === i,
                              r.status === "Confirmed"
                                ? "Unclear"
                                : "Confirmed",
                            ),
                            "Status updated",
                          )
                        }
                      >
                        Mark{" "}
                        {r.status === "Confirmed" ? "unclear" : "confirmed"}
                      </button>
                      <button
                        onClick={() =>
                          settle(
                            wanted(s, i, false),
                            "Left out of the work and the questions",
                          )
                        }
                      >
                        <Ban />
                        Not wanted
                      </button>
                    </div>
                  ) : (
                    <button
                      className="mt-2"
                      onClick={() => start("Add client reply")}
                    >
                      <Plus />
                      Add client reply
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
        {!active.some((r) => r.status === filter) && filter !== "All" && (
          <p className="hint">No {shown(filter).toLowerCase()} findings.</p>
        )}
      </div>
      {unwanted.length > 0 && (
        <section className="unwanted">
          <h3>
            Not wanted <small>{unwanted.length}</small>
          </h3>
          <p className="hint">
            Kept out of the work and the questions. The brief lists these as not
            included.
          </p>
          {unwanted.map(({ quote, i }) => (
            <div className="row" key={i}>
              <span>“{quote}”</span>
              <button
                className="btn"
                aria-label={"Put back “" + quote + "”"}
                onClick={() => settle(wanted(s, i, true), "Put back")}
              >
                <Undo2 /> Put back
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
  const limit = action === "Add client reply" ? 15000 - raw.length - 2 : 15000;
  return (
    <>
      <Cursor />
      <Mouse />
      {opening && <Intro done={finishIntro} />}
      <div className="room" aria-hidden="true" />
      <div className="screen">
        <div
          className="screen-scroll"
          id="screen-scroll"
          onScroll={(e) => {
            const el = e.currentTarget;
            el.toggleAttribute("data-scrolled", el.scrollTop > 3);
          }}
        >
          <header>
            <nav className="wrap row">
              <div className="identity">
                <div className="brand">
                  <button
                    title="All projects"
                    aria-label="BriefReady home"
                    onClick={() => visit("home")}
                  >
                    <FoldMark />
                    BriefReady
                  </button>
                </div>
              </div>
              <div className="nav-links">
                <button
                  aria-current={home ? "page" : undefined}
                  onClick={() => visit("home")}
                >
                  Home
                </button>
                <Dashboard open={start} />
                <button onClick={showTools}>Business tools</button>
                <AskButton open={start} />
                <button
                  aria-label="How it works"
                  className="help"
                  onClick={() => start("How it works")}
                >
                  How it works
                </button>
              </div>
              <div className="nav-end">
                <span className="saved">
                  <HardDrive />
                  {writing
                    ? "Saving…"
                    : local
                      ? session.name
                        ? cloud
                          ? "Synced"
                          : "Saved to account"
                        : "Saved locally"
                      : "Not saved"}
                </span>
                <MotionButton />
                <Theme />
                <Account
                  session={session}
                  flush={flush}
                  adopt={() => {
                    const guest = migrate(restore());
                    change(merge(book, guest));
                    toast("Guest projects copied");
                  }}
                />
                <button
                  className="btn blue"
                  aria-label="New review"
                  onClick={() => start("New review")}
                >
                  <Plus />
                  <span>New review</span>
                </button>
                <Menu
                  mail={!!google}
                  project={raw ? project : undefined}
                  home={home ? undefined : () => visit("home")}
                  counts={
                    raw && !home
                      ? {
                          "Scope audit": total + " findings",
                          "Draft brief": "Edit and share",
                          Checklist:
                            s.list.filter((x) => x.checked).length +
                            " of " +
                            s.list.length +
                            " done",
                          Questions: selectedQuestions + " selected",
                        }
                      : undefined
                  }
                  view={(t) => {
                    switchTab(t);
                    showReview();
                  }}
                  open={start}
                />
              </div>
            </nav>
          </header>
          {home ? (
            <Home
              book={book}
              open={start}
              enter={(id) => {
                store({ ...book, active: id });
                undo(null);
                switchTab(tabs[0]);
                visit("project");
              }}
              trySample={(r) => {
                put(create(r));
                undo(null);
                switchTab(tabs[0]);
                visit("project");
              }}
            />
          ) : (
            <main>
              <section className="hero">
                <Watermark word="BRIEFREADY" />
                <div className="wrap hero-grid">
                  <div className="hero-copy">
                    <div className="eyebrow">
                      <span className="index-glyph" aria-hidden="true" />
                      {!raw
                        ? "Brief workspace"
                        : sample
                          ? "Sample project"
                          : p.approval
                            ? "Approved project"
                            : "Project review"}
                    </div>
                    <div className="title-line">
                      <h1 key={p.id} title={raw ? project : undefined}>
                        {raw ? project : "Brief workspace"}
                      </h1>
                      {raw && (
                        <button
                          aria-label="Rename project"
                          title="Rename project"
                          onClick={() => start("Rename project", project)}
                        >
                          <PenLine size={16} />
                        </button>
                      )}
                    </div>
                    {here(room) && !room!.approval && (
                      <p className="live-now" role="status">
                        Your client is answering now
                      </p>
                    )}
                    {owed > 0 && (
                      <button
                        className="owed"
                        onClick={() => start("Client approval")}
                      >
                        Approved. Wait for the {rupees(owed)} advance before you
                        start work.
                      </button>
                    )}
                    {!!raw && (
                      <div className="tallies">
                        {statuses.map((k) => (
                          <button
                            key={k}
                            className={k}
                            onClick={() => {
                              switchTab(tabs[0]);
                              select(k);
                              showReview();
                            }}
                          >
                            <b>{active.filter((r) => r.status === k).length}</b>
                            {shown(k).toLowerCase()}
                          </button>
                        ))}
                      </div>
                    )}
                    <p className="stage-key">
                      {raw
                        ? "Solid files are confirmed, crooked ones are unclear and outlines were not found. Select a file to open it."
                        : "Paste a client’s message. Each detail becomes a file, so you can see what still needs an answer."}
                    </p>
                    <div className="hero-actions">
                      {!!raw && (
                        <button
                          className="pill dark-pill"
                          onClick={() => {
                            switchTab(tabs[0]);
                            select(
                              open.some((r) => r.status === "Missing")
                                ? "Missing"
                                : open.length
                                  ? "Unclear"
                                  : "All",
                            );
                            pick(-1);
                            showReview();
                          }}
                        >
                          {open.length
                            ? "See what to ask"
                            : "Check the findings"}
                          <i>
                            <ArrowRight />
                          </i>
                        </button>
                      )}
                      <button
                        className="btn"
                        onClick={() => start("Load sample")}
                      >
                        <Layers />
                        Load sample
                        <ChevronDown size={14} />
                      </button>
                      {!!raw && (
                        <button
                          className="btn"
                          onClick={() => start("Export review")}
                        >
                          <Download />
                          Export all
                        </button>
                      )}
                    </div>
                  </div>
                  <Stage
                    rows={rows}
                    tab={tab}
                    selected={selected}
                    filter={tab === tabs[0] ? filter : "All"}
                    pick={(i) => locate(i, true)}
                    projects={() => start("Projects")}
                  />
                </div>
                {!!raw && (
                  <div className="wrap hero-bar">
                    <span>{p.preset} project</span>
                    <span>
                      {total - open.length} of {total} details confirmed
                    </span>
                    <button onClick={showReview}>
                      Go to the review
                      <ArrowDown />
                    </button>
                  </div>
                )}
              </section>
              <div className="wrap">
                {!local && (
                  <p className="warning">
                    Changes are not saved. Export the current brief and check
                    storage before closing.
                  </p>
                )}
                {!!raw && <Toolbar p={p} open={start} />}
                {!!raw && <ProjectKit open={start} />}
                {previous && (
                  <div className="undo">
                    <button
                      onClick={() => {
                        commit(previous);
                        toast("Previous review restored");
                      }}
                    >
                      <Undo2 />
                      Undo last review change
                    </button>
                    <button
                      aria-label="Dismiss undo"
                      onClick={() => undo(null)}
                    >
                      <X />
                    </button>
                  </div>
                )}
                {!raw ? (
                  <section className="card p-10 text-center">
                    <h2>Ready for a new request?</h2>
                    <button
                      className="btn blue mt-4"
                      onClick={() => start("New review")}
                    >
                      Paste a request
                    </button>
                  </section>
                ) : (
                  <div className="workspace">
                    <aside>
                      <article
                        className="card source"
                        data-annotated={annotated}
                      >
                        <div className="row">
                          <h2>Client request</h2>
                          <button
                            className="edit"
                            onClick={() => start("Edit request", raw)}
                          >
                            <PenLine />
                            Edit
                          </button>
                        </div>
                        <div
                          className="original"
                          key={p.id + ":" + s.messages.length}
                        >
                          {s.messages.map(original)}
                        </div>
                        <div className="legend">
                          <button className="jump" onClick={showReview}>
                            Review <ArrowDown size={13} />
                          </button>
                          {s.rows.some((r) => r.quote) && (
                            <button
                              className="annotation-toggle"
                              aria-pressed={annotated}
                              onClick={() => setAnnotated((v) => !v)}
                            >
                              {annotated ? (
                                <EyeOff size={15} />
                              ) : (
                                <Eye size={15} />
                              )}
                              {annotated
                                ? "Hide annotations"
                                : "Show annotations"}
                            </button>
                          )}
                          {annotated && (
                            <div className="annotation-key">
                              <span className="Confirmed">Confirmed</span>
                              <span className="Unclear">Unclear</span>
                            </div>
                          )}
                        </div>
                        <button
                          className="btn pale w-full"
                          onClick={() => start("Add client reply")}
                        >
                          <Reply />
                          Add client reply
                        </button>
                      </article>
                      <article className="card follow">
                        <div className="row">
                          <h3>
                            <MessagesSquare />
                            Client follow-up
                          </h3>
                          <b>{selectedQuestions} selected</b>
                        </div>
                        <p>
                          {open.length
                            ? "Review the questions to ask before you commit to the scope."
                            : "Check the draft for anything else to ask."}
                        </p>
                        <button
                          onClick={() => {
                            switchTab("Questions");
                            document.getElementById("review")?.scrollIntoView();
                          }}
                        >
                          Review questions <ArrowRight />
                        </button>
                      </article>
                      <div className="privacy">
                        <LockKeyhole />
                        {session.name
                          ? cloud
                            ? "Encrypted account · 2FA enabled"
                            : "Local account · 2FA enabled"
                          : "Guest review on this device"}
                        <button onClick={() => start("Clear data")}>
                          Clear data
                        </button>
                      </div>
                    </aside>
                    <section
                      className="card panel"
                      id="review"
                      tabIndex={-1}
                      aria-label="Project review"
                    >
                      <div className="tabs">
                        <TabRule index={tabs.indexOf(tab)} />
                        {tabs.map((t, i) => {
                          const Icon = icons[i];
                          return (
                            <button
                              key={t}
                              aria-pressed={tab === t}
                              onClick={() => switchTab(t)}
                            >
                              <Icon />
                              {t}
                            </button>
                          );
                        })}
                      </div>
                      <div key={tab + p.id} className="content" data-view={tab}>
                        {tab === tabs[0] ? (
                          audit
                        ) : (
                          <>
                            <div className="page-title">
                              <Stationery screen={tab} />
                              <div>
                                <h2>{tab}</h2>
                                <small>
                                  {tab === "Draft brief"
                                    ? "Edit the brief before sharing it."
                                    : tab === "Questions"
                                      ? selectedQuestions +
                                        " selected for the client"
                                      : s.list.filter((x) => x.checked).length +
                                        " of " +
                                        s.list.length +
                                        " complete"}
                                </small>
                              </div>
                            </div>
                            {output(tab)}
                            {tab === "Draft brief"
                              ? Object.entries(s.fields).map(([k, v]) => (
                                  <label className="field" key={k}>
                                    {k}
                                    <textarea
                                      rows={Math.min(
                                        9,
                                        Math.max(2, v.split("\n").length),
                                      )}
                                      value={v}
                                      onChange={(e) =>
                                        set({
                                          ...s,
                                          dirty: true,
                                          fields: {
                                            ...s.fields,
                                            [k]: e.target.value,
                                          },
                                        })
                                      }
                                    />
                                  </label>
                                ))
                              : editor(tab === "Questions")}
                          </>
                        )}
                      </div>
                    </section>
                  </div>
                )}
              </div>
            </main>
          )}
          <footer>
            <div className="wrap">
              <div className="foot-cta">
                <h2>Got another messy request? Turn it into a brief.</h2>
                <button
                  className="pill light-pill"
                  onClick={() => start("New review")}
                >
                  Start a review
                  <i>
                    <ArrowUpRight />
                  </i>
                </button>
              </div>
              <div className="foot-notes">
                <div>
                  <h3>Every finding has a source</h3>
                  <p>
                    Select one to see the exact words the client used. Nothing
                    is filled in for them.
                  </p>
                </div>
                <div>
                  <h3>Scope changes stay visible</h3>
                  <p>
                    New replies are compared with the approved brief, so extra
                    work is easy to spot.
                  </p>
                </div>
                <div>
                  <h3>Works inside Claude</h3>
                  <p>
                    The same checks are available to AI assistants through this
                    site’s own MCP address.
                  </p>
                </div>
              </div>
              <div className="foot-end">
                BriefReady, by Tech Solverzz
                <button onClick={() => start("How accurate it is")}>
                  How accurate it is
                </button>
              </div>
            </div>
            <Watermark word="BRIEFREADY" />
          </footer>
        </div>
      </div>
      <dialog
        className={
          tools.includes(action) || isBusiness(action) ? "tools-dialog" : ""
        }
        data-screen={action}
        aria-labelledby="screen-title"
        ref={ref}
        onCancel={() => dialog("")}
      >
        <div className="row mb-4">
          <h2 id="screen-title" key={action}>
            <Stationery screen={action} />
            {action}
          </h2>
          <button aria-label="Close" onClick={() => dialog("")}>
            <X />
          </button>
        </div>
        {tools.includes(action) ? (
          <ToolBody
            key={action}
            p={p}
            action={action}
            commit={commit}
            open={start}
            change={change}
            book={book}
            say={toast}
            keep={put}
            online={cloud}
            room={room}
            problem={problem}
          />
        ) : isBusiness(action) ? (
          <BusinessTool
            key={action + p.id}
            {...{ action, p, book }}
            keep={put}
            open={start}
            pick={(id, screen = action) => {
              store({ ...book, active: id });
              undo(null);
              dialog(screen);
            }}
            sample={() => {
              const old = book.projects.find((x) => x.id === sampleId);
              put(old || sampleJob());
              undo(null);
            }}
            online={cloud}
            say={toast}
          />
        ) : action === "How accurate it is" ? (
          <Accuracy />
        ) : action === "Use in AI apps" ? (
          <Connect p={p} say={toast} />
        ) : action === "Connect Gmail" ? (
          <Gmail id={google} start onText={(v) => start("New review", v)} />
        ) : action === "Rename project" ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (text.trim()) {
                set({ ...s, title: text.trim() });
                dialog("");
                write("");
              }
            }}
          >
            <label className="field">
              Project name
              <input
                maxLength={70}
                autoFocus
                value={text}
                onFocus={(e) => e.target.select()}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <button className="btn blue mt-4" disabled={!text.trim()}>
              Save name
            </button>
          </form>
        ) : action === "Load sample" ? (
          <>
            <p>Each sample opens as a separate project.</p>
            <button
              className="samplebtn"
              onClick={() => {
                commit(scenario());
                start("Compare versions");
              }}
            >
              Scope change demo
              <ChevronRight />
            </button>
            {Object.entries(samples).map(([name, v]) => (
              <button
                key={name}
                className="samplebtn"
                onClick={() => load(build([v]))}
              >
                {name}
                <ChevronRight />
              </button>
            ))}
          </>
        ) : action === "Clear data" ? (
          <>
            <Backup book={book} change={change} say={toast} />
            <p className="mt-4">
              Remove ALL projects, approvals and version history from{" "}
              {session.name ? "your account" : "this browser"}?
            </p>
            <button
              className="btn mt-4 text-red-700"
              onClick={() => load(blank())}
            >
              Clear permanently
            </button>
          </>
        ) : action === "How it works" ? (
          <>
            <p>
              Open New review and paste one request in English or Hinglish, or
              import a WhatsApp chat. Select Show annotations to see which
              phrases have findings. Choose an underlined phrase to inspect it.
              Filter by status to see what still needs a decision.
            </p>
            <p>
              Use Projects to switch between briefs. Open the readiness ring to
              change project type. Add client reply saves a version. Compare
              shows what changed. Risks highlights scope additions and possible
              conflicts. History lets you restore old drafts.
            </p>
            <p>
              Local rules may miss context. Verify the draft and mark uncertain
              quotes before exporting. The review runs in this browser. Text
              goes to an AI company only when you send a question in Ask Briefly
              with the AI box ticked, or read a screenshot. Clear data on shared
              devices.
            </p>
            <p>
              Found something the client does not want? Open it and choose Not
              wanted. It leaves the work and the questions.
            </p>
            <button className="btn" onClick={() => start("How accurate it is")}>
              See how accurate it is
            </button>
            <button className="btn" onClick={() => start("Use in AI apps")}>
              Use in other AI apps
            </button>
            <button
              className="btn replay-intro"
              type="button"
              onClick={() => {
                if (!canPlayIntro()) {
                  toast("Turn off reduced motion to replay the intro.");
                  dialog("");
                  return;
                }
                dialog("");
                setOpening(true);
              }}
            >
              Replay intro
            </button>
            <details>
              <summary>Third-party licenses</summary>
              <pre>{licenses}</pre>
            </details>
          </>
        ) : action === "Export review" ? (
          <>
            {output()}
            <div className="mt-4">
              <PDFButton p={p} />
            </div>
          </>
        ) : action === "Copy manually" ? (
          <textarea
            rows={8}
            onFocus={(e) => e.target.select()}
            readOnly
            value={text}
          />
        ) : (
          <>
            <p>
              {action === "Add client reply"
                ? "Paste the client’s answer to update the review."
                : "Paste a client message or project description."}{" "}
              {s.dirty && action !== "New review"
                ? "Your edits will remain in History."
                : ""}
            </p>
            {action === "New review" && (
              <div className="project-form">
                <label className="tool-field">
                  Project name
                  <input
                    value={title}
                    maxLength={70}
                    placeholder="Optional"
                    onChange={(e) => rename(e.target.value)}
                  />
                </label>
                <Presets value={preset} onSelect={choose} />
              </div>
            )}
            <ChatImport
              text={text}
              onText={write}
              kept={whole}
              keep={setWhole}
            />
            <Gmail key={"mail" + action} id={google} onText={write} />
            <Voice value={text} onText={write} />
            <textarea
              key={action}
              aria-label="Client message"
              autoFocus
              rows={7}
              value={text}
              placeholder="Paste a chat or email here…"
              onChange={(e) => write(e.target.value)}
            />
            <div className="row mt-4">
              <small>
                {text.length} / {Math.max(0, limit)}
              </small>
              <button
                className="btn blue"
                disabled={!text.trim() || text.length > limit || mixed}
                title={mixed ? "Choose which person is the client" : undefined}
                onClick={submit}
              >
                <ScanText />
                {action === "Add client reply"
                  ? "Review reply"
                  : "Analyze request"}
              </button>
            </div>
          </>
        )}
      </dialog>
      <Chat
        p={home ? nobody : p}
        open={asking}
        show={ask}
        go={start}
        say={toast}
        doubt={(quote) =>
          settle(
            mark(
              (j) =>
                s.rows[j].status === "Confirmed" && s.rows[j].quote === quote,
              "Unclear",
            ),
            "Marked unclear",
          )
        }
        add={(hint) => {
          if (
            s.dirty &&
            !confirm(
              "Rebuild the outputs and replace manual edits? The current version stays in History.",
            )
          )
            return false;
          const next = addFinding(p, hint);
          if (!next) {
            toast("Those words already have a finding");
            return false;
          }
          put(revise(p, next, "Before added detail"));
          undo(p);
          toast("Added to the review");
          return true;
        }}
      />
      <div role="status">
        {note && (
          <div className="toast">
            <Check />
            {note}
          </div>
        )}
      </div>
    </>
  );
}
/** On the home page no project is open, so Briefly talks about none. */
const nobody = create(build([]));
const root = createRoot(document.getElementById("root")!);
const trying = location.hash === "#demo";
addEventListener("hashchange", () => {
  if (
    location.hash.startsWith("#client=") ||
    trying !== (location.hash === "#demo")
  )
    location.reload();
});
const link = clientToken();
if (link) root.render(<ClientPage token={link} />);
else if (trying) root.render(<Demo />);
else
  current()
    .then((session) => root.render(<App session={session} />))
    .catch(() =>
      root.render(
        <main className="wrap py-12">
          <h2>
            {hosted
              ? "Your account is unavailable"
              : "Local server unavailable"}
          </h2>
          <p>
            {hosted
              ? "Check your connection and try again. Your saved projects are safe."
              : "Restart BriefReady and reload this page."}
          </p>
          <button className="btn mt-4" onClick={() => location.reload()}>
            Retry
          </button>
        </main>,
      ),
    );
