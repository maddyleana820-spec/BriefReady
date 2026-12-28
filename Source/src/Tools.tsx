import { useState } from "react";
import {
  Check,
  ChevronRight,
  FolderOpen,
  History,
  GitCompareArrows,
  ShieldCheck,
  AlertTriangle,
  Download,
  Trash2,
  Search,
  ArrowRight,
  Bookmark,
  RotateCcw,
  ReceiptText,
} from "lucide-react";
import { format } from "./model";
import {
  type Project,
  type Book,
  type Preset,
  presets,
  score,
  changes,
  report,
  review,
  revise,
  snapshot,
  nameOf,
  priorities,
} from "./projects";
import { downloadBrief } from "./pdf";
import { Backup } from "./Share";
import { ClientLink, ReceiptCheck } from "./Client";
import { QuoteTool } from "./QuoteTool";
import { Timeline } from "./Timeline";
import { Payments } from "./Money";
import { agreed, paper, priced, rupees, totals } from "./quote";
import type { Room } from "./room";
export const tools = [
  "Projects",
  "Brief readiness",
  "Risks & conflicts",
  "Compare versions",
  "Version history",
  "Client approval",
  "Quote",
];
const date = (n: number) =>
  new Date(n).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export const Dashboard = ({ open }: { open: (v: string) => void }) => (
  <button
    className="btn"
    aria-label="Projects"
    title="Projects"
    onClick={() => open(tools[0])}
  >
    <FolderOpen />
    Projects
  </button>
);
export function PDFButton({ p, index }: { p: Project; index?: number }) {
  const [busy, set] = useState(false);
  return (
    <button
      className="btn"
      disabled={busy}
      onClick={async () => {
        set(true);
        try {
          await downloadBrief(p, index);
        } catch {
          alert("PDF export failed. Check the brief and try again.");
        } finally {
          set(false);
        }
      }}
    >
      <Download />
      {busy
        ? "Preparing…"
        : index !== undefined
          ? "Download comparison PDF"
          : "Export PDF"}
    </button>
  );
}
export function Toolbar({
  p,
  open,
}: {
  p: Project;
  open: (v: string) => void;
}) {
  const stats = score(p.review),
    info = report(p);
  // Work with a price on it is no longer a surprise.
  const loose = info.sources.filter(
    (x) => !p.extras?.some((e) => e.source === x.label),
  ).length;
  const money =
    agreed(p) || (priced(p.quote) && totals(p.quote.items, p.quote.gst).total);
  return (
    <section className="card tools" aria-label="Project tools">
      <button onClick={() => open(tools[1])} className="readiness">
        <svg viewBox="0 0 44 44" aria-hidden>
          <circle
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="var(--edge)"
            strokeWidth="4"
          />
          <circle
            key={stats.value}
            className="progress"
            cx="22"
            cy="22"
            r="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={stats.value + " 100"}
            transform="rotate(-90 22 22)"
          />
        </svg>
        <span>
          <strong>
            <span>{stats.value}%</span> ready
          </strong>
          <small>
            {p.preset} · {stats.done}/{stats.total} confirmed
          </small>
        </span>
      </button>
      <button onClick={() => open(tools[2])}>
        <AlertTriangle />
        Risks <b>{info.risks.length + loose}</b>
      </button>
      <button onClick={() => open(tools[3])}>
        <GitCompareArrows />
        Compare{info.additions.length > 0 && <b>+{info.additions.length}</b>}
      </button>
      <button onClick={() => open(tools[4])}>
        <History />
        History
      </button>
      <button onClick={() => open(tools[6])}>
        <ReceiptText />
        Quote
        {loose > 0 && p.versions.some((v) => v.approval) ? (
          <b>{loose} to price</b>
        ) : (
          money && <b>{rupees(money)}</b>
        )}
      </button>
      <button onClick={() => open(tools[5])}>
        <ShieldCheck />
        {p.approval ? "Approved" : "Approval"}
      </button>
      <PDFButton p={p} />
    </section>
  );
}
export function Presets({
  value,
  onSelect,
}: {
  value: Preset;
  onSelect: (v: Preset) => void;
}) {
  return (
    <label className="tool-field">
      Project type
      <select
        value={value}
        onChange={(e) => onSelect(e.target.value as Preset)}
      >
        {presets.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}
function Group({
  name,
  items,
  kind,
}: {
  name: string;
  items: string[];
  kind: string;
}) {
  return items.length ? (
    <section className={"diff " + kind}>
      <h3>{name}</h3>
      {items.map((x) => (
        <p key={x}>{x}</p>
      ))}
    </section>
  ) : null;
}
export function ToolBody({
  action,
  book,
  p,
  commit,
  open,
  change,
  say,
  keep,
  online,
  room,
  problem,
}: {
  room?: Room;
  problem: string;
  keep: (p: Project) => void;
  online: boolean;
  say: (v: string) => void;
  action: string;
  book: Book;
  p: Project;
  commit: (value: Project) => void;
  open: (v: string) => void;
  change: (b: Book) => void;
}) {
  const [search, find] = useState(""),
    [preset, choose] = useState(p.preset),
    [index, select] = useState(Math.max(0, p.versions.length - 1)),
    [name, who] = useState(""),
    [channel, via] = useState("Email"),
    [note, write] = useState(""),
    [status, filter] = useState("All");
  const r = p.review,
    s = score(r),
    info = report(p),
    history = p.versions;
  const [sort, sortBy] = useState("Recent");
  const all = book.projects.filter((v) => v.review.messages.length);
  const approved = all.filter((v) => v.approval).length;
  const scopeQuestion =
    "Should we quote " +
    info.sources.map((x) => "“" + x.quote + "”").join(" and ") +
    " separately, or adjust the existing scope and timeline?";
  const hasScopeQuestion = r.questions.some((x) => x.text === scopeQuestion);
  const found = book.projects
    .filter(
      (v) =>
        v.review.messages.length &&
        (status === "All" || (v.approval ? "Approved" : "Draft") === status) &&
        [nameOf(v.review), v.preset, ...v.review.messages]
          .join(" ")
          .toLowerCase()
          .includes(search.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? nameOf(a.review).localeCompare(nameOf(b.review))
        : sort === "Lowest readiness"
          ? score(a.review).value - score(b.review).value
          : sort === "Highest readiness"
            ? score(b.review).value - score(a.review).value
            : b.time - a.time,
    );
  if (action === tools[0])
    return (
      <div className="tool-body">
        <div className="overview">
          {[
            [all.length, "Projects"],
            [all.length - approved, "Drafts"],
            [approved, "Approved"],
          ].map(([n, k]) => (
            <div key={k}>
              <strong>{n}</strong>
              <small>{k}</small>
            </div>
          ))}
        </div>
        <div className="search-tools">
          <Search />
          <input
            aria-label="Search projects"
            placeholder="Search projects or client text"
            value={search}
            onChange={(e) => find(e.target.value)}
          />
          <select
            aria-label="Project status"
            value={status}
            onChange={(e) => filter(e.target.value)}
          >
            {["All", "Draft", "Approved"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        <div className="row order">
          <small>{found.length} results</small>
          <select
            aria-label="Sort projects"
            value={sort}
            onChange={(e) => sortBy(e.target.value)}
          >
            {["Recent", "Name", "Lowest readiness", "Highest readiness"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
        </div>
        {found.map((v) => (
          <div className="project-item" key={v.id}>
            <button onClick={() => change({ ...book, active: v.id })}>
              <span className="project-label">
                <strong>{nameOf(v.review)}</strong>
                {v.id === book.active && <em>Current</em>}
                <small>
                  {v.preset} · {v.approval ? "Approved" : "Draft"} ·{" "}
                  {date(v.time)}
                </small>
              </span>
              <span className="percent">
                <b>{score(v.review).value}%</b>
                <progress
                  value={score(v.review).value}
                  max="100"
                  aria-label="Readiness"
                />
              </span>
            </button>
            <button
              aria-label={"Delete " + nameOf(v.review)}
              onClick={() => {
                if (!confirm("Delete this project and all of its versions?"))
                  return;
                const left = book.projects.filter((x) => x.id !== v.id);
                change({
                  projects: left,
                  active:
                    v.id === book.active ? left[0]?.id || "" : book.active,
                });
              }}
            >
              <Trash2 />
            </button>
          </div>
        ))}
        {!found.length && <p>No matching projects.</p>}
        <button className="btn blue mt-4" onClick={() => open("New review")}>
          New project <ArrowRight />
        </button>
        <Backup book={book} change={change} say={say} />
      </div>
    );
  if (action === tools[1])
    return (
      <div className="tool-body">
        <h3>
          {s.done} of {s.total} findings confirmed · {s.value}%
        </h3>
        <p>
          Confirmed findings divided by all active findings, rounded to a whole
          percent. Each finding counts once. Resolved wording is excluded.
          Editing a draft field alone does not verify a requirement.
        </p>
        <div className="scorebar">
          <progress value={s.value} max="100" aria-label="Brief readiness" />
        </div>
        <h3>Questions by priority</h3>
        {priorities(r).map(({ name, count, questions }, i) => (
          <details key={name} open={i === 0 && count > 0}>
            <summary>
              P{i + 1} · {name} ({questions.length})
            </summary>
            {questions.length ? (
              questions.map((q) => <p key={q}>{q}</p>)
            ) : (
              <p>No open questions.</p>
            )}
          </details>
        ))}
        <h3>Still open</h3>
        {r.rows
          .filter((x) => !x.resolved && x.status !== "Confirmed")
          .map((x, i) => (
            <div className="decision" key={i}>
              {x.label} {x.quote && " · “" + x.quote + "”"}
              <small>{x.status}</small>
            </div>
          ))}
        {s.done === s.total && (
          <p>No open findings detected. Verify the brief before sharing.</p>
        )}
        <Presets value={preset} onSelect={choose} />
        <p>
          Changing the preset saves a version and rebuilds the draft and
          questions from the messages.
        </p>
        <button
          className="btn blue"
          disabled={preset === p.preset}
          onClick={() =>
            commit(
              revise(
                p,
                review(r.messages, preset, r.title, r.rows),
                "Before preset change",
                preset,
              ),
            )
          }
        >
          Apply preset
        </button>
      </div>
    );
  if (action === tools[2])
    return (
      <div className="tool-body">
        <h3>Possible contradictions · {info.conflicts.length}</h3>
        {info.conflicts.map((x, i) => (
          <section className="risk conflict" key={i}>
            <strong>{x.label}</strong>
            <p>{x.quotes.map((q) => "“" + q + "”").join(" / ")}</p>
            {x.question}
          </section>
        ))}
        {!info.conflicts.length && (
          <p>No conflicting values detected by the current rules.</p>
        )}
        <h3>Potential scope creep · {info.additions.length}</h3>
        <p>
          {!history.length
            ? "Add a client reply to check for extra work."
            : p.approval
              ? "This version is the approved baseline."
              : "Newly confirmed work compared with the " +
                info.baseline +
                ". Check for changes in cost or timing before agreeing."}
        </p>
        {info.sources.map((item) => {
          const x = p.extras?.find((e) => e.source === item.label);
          return (
            <section
              key={item.label}
              className={"risk" + (x ? "" : " conflict")}
            >
              <strong>{item.label}</strong>
              <p>
                {item.source} · “{item.message}”
              </p>
              {x && (
                <p>
                  {rupees(x.amount)}{" "}
                  {!x.decision
                    ? "sent, waiting for the client"
                    : x.decision.ok
                      ? "approved by the client"
                      : "declined by the client"}
                </p>
              )}
            </section>
          );
        })}
        {info.sources.some(
          (x) => !p.extras?.some((e) => e.source === x.label),
        ) &&
          history.some((v) => v.approval) && (
            <button className="btn blue mr-2" onClick={() => open("Quote")}>
              <ReceiptText /> Price this change
            </button>
          )}
        {info.sources.length > 0 && (
          <button
            className="btn"
            onClick={() => {
              const question = scopeQuestion;
              if (!hasScopeQuestion)
                commit(
                  revise(
                    p,
                    {
                      ...r,
                      dirty: true,
                      questions: [
                        { text: question, p: 1, checked: true },
                        ...r.questions,
                      ],
                    },
                    "Before scope question",
                  ),
                );
              else open("Compare versions");
            }}
          >
            {hasScopeQuestion ? "Compare versions" : "Add scope question"}
          </button>
        )}
        <h3>Delivery risks · {info.risks.length}</h3>
        {info.risks.map((x) => (
          <section className="risk" key={x.label}>
            <strong>
              P{x.rank} · {x.label}
            </strong>
            <p>{x.impact}</p>
            {x.question}
          </section>
        ))}
        {!info.risks.length && <p>No unresolved findings.</p>}
      </div>
    );
  if (action === tools[3]) {
    if (!history.length)
      return (
        <div className="tool-body">
          <p>
            Add a client reply or save your first version in History to compare
            changes.
          </p>
          <button className="btn blue" onClick={() => open("Add client reply")}>
            Add client reply
          </button>
        </div>
      );
    const before = history[index].review,
      d = changes(before, r);
    return (
      <div className="tool-body">
        <label className="tool-field">
          Compare current draft with
          <select value={index} onChange={(e) => select(+e.target.value)}>
            {history.map((v, i) => (
              <option key={i} value={i}>
                v{i + 1} · {v.reason} · {date(v.time)}
              </option>
            ))}
          </select>
        </label>
        <div className="comparison" key={index}>
          <div>
            Before · v{index + 1}
            <strong>{score(before).value}% ready</strong>
          </div>
          <ArrowRight />
          <div>
            Now · v{history.length + 1}
            <strong>{s.value}% ready</strong>
          </div>
        </div>
        <div className="row changes-row">
          <strong>{d.fields.length} fields changed</strong>
          <PDFButton p={p} index={index} />
        </div>
        {r.messages.length > before.messages.length &&
          before.messages.every((m, i) => m === r.messages[i]) && (
            <details>
              <summary>Show new client messages</summary>
              {r.messages.slice(before.messages.length).map((m, i) => (
                <p key={i}>{m}</p>
              ))}
            </details>
          )}
        <Group name="Newly confirmed" items={d.confirmed} kind="gain" />
        <Group name="No longer confirmed" items={d.removed} kind="warn" />
        <Group name="No longer open" items={d.cleared} kind="gain" />
        <Group name="New open decisions" items={d.pending} kind="warn" />
        {d.fields.map((k) => (
          <div className="compare-field" key={k}>
            <h3>{k}</h3>
            <div className="sides">
              <span>{before.fields[k] || "—"}</span>
              <span>{r.fields[k] || "—"}</span>
            </div>
          </div>
        ))}
        {(["Checklist", "Questions"] as const).map(
          (tab) =>
            format(before, "Concise chat", tab) !==
              format(r, "Concise chat", tab) && (
              <details key={tab}>
                <summary>{tab} changes</summary>
                <div className="sides">
                  <span>{format(before, "Concise chat", tab)}</span>
                  <span>{format(r, "Concise chat", tab)}</span>
                </div>
              </details>
            ),
        )}
        {format(before, "Concise chat") === format(r, "Concise chat") && (
          <p>The exported text is unchanged.</p>
        )}
      </div>
    );
  }
  if (action === tools[4])
    return (
      <div className="tool-body">
        <Timeline p={p} />
        <h3>
          Current · v{history.length + 1} · {p.approval ? "Approved" : "Draft"}
        </h3>
        <p>
          Save a checkpoint before editing. Reanalysis also saves the previous
          version. Restoring creates a new draft.
        </p>
        <button
          className="btn blue"
          onClick={() =>
            commit({
              ...p,
              time: Date.now(),
              versions: [...history, snapshot(p, "Manual checkpoint")],
            })
          }
        >
          <Bookmark />
          Save version
        </button>
        {[...history].reverse().map((v, i) => (
          <details key={history.length - i}>
            <summary>
              v{history.length - i} · {v.reason} · {date(v.time)}
            </summary>
            {v.approval && (
              <p>
                Approval recorded for {v.approval.name} via {v.approval.channel}{" "}
                on {new Date(v.approval.at).toLocaleString()}. {v.approval.note}
              </p>
            )}
            <pre>{format(v.review, "Concise chat")}</pre>
            <button
              className="btn mt-4"
              onClick={() =>
                commit(revise(p, v.review, "Before restore", v.preset))
              }
            >
              <RotateCcw />
              Restore as draft
            </button>
          </details>
        ))}
      </div>
    );
  if (action === tools[6])
    return (
      <QuoteTool p={p} keep={keep} online={online} open={open} say={say} />
    );
  if (p.approval)
    return (
      <div className="tool-body">
        <h3>Approval recorded · v{history.length + 1}</h3>
        <p>
          {p.approval.name} · {p.approval.channel} ·{" "}
          {new Date(p.approval.at).toLocaleString()}
        </p>
        <p>{p.approval.note}</p>
        {p.approval.receipt && (
          <ReceiptCheck receipt={p.approval.receipt} brief={paper(p)} />
        )}
        <Payments p={p} keep={keep} />
        <p>
          {p.approval.receipt
            ? "The client approved this exact wording through your private link. The receipt proves the wording and time, not the person’s legal identity."
            : "This is a record you entered yourself."}{" "}
          A change to the brief will create a draft and preserve this approved
          version.
        </p>
        <button
          className="btn"
          onClick={() => commit(revise(p, r, "Reopened"))}
        >
          Reopen as draft
        </button>
      </div>
    );
  return (
    <>
      <ClientLink
        p={p}
        keep={keep}
        commit={commit}
        online={online}
        say={say}
        room={room}
        problem={problem}
      />
      <form
        className="tool-body"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim() && note.trim())
            commit({
              ...p,
              approval: {
                name: name.trim(),
                channel,
                note: note.trim(),
                at: new Date().toISOString(),
              },
              time: Date.now(),
            });
        }}
      >
        <p>
          <strong>Or record it yourself.</strong> Enter confirmation you have
          received for v{history.length + 1}. This does not verify identity or
          send anything.
        </p>
        <details>
          <summary>Review the exact brief</summary>
          <pre>{format(r, "Concise chat")}</pre>
        </details>
        <label className="tool-field">
          Client or approver
          <input
            required
            maxLength={100}
            value={name}
            onChange={(e) => who(e.target.value)}
          />
        </label>
        <label className="tool-field">
          Confirmation channel
          <select value={channel} onChange={(e) => via(e.target.value)}>
            {["Email", "Chat", "Meeting", "Signed document", "Other"].map(
              (k) => (
                <option key={k}>{k}</option>
              ),
            )}
          </select>
        </label>
        <label className="tool-field">
          Confirmation note or reference
          <textarea
            required
            maxLength={800}
            placeholder="What was approved? Include any exceptions."
            value={note}
            onChange={(e) => write(e.target.value)}
          />
        </label>
        <label className="attest">
          <input required type="checkbox" />I received approval for this
          version, including its {s.total - s.done} open findings.
        </label>
        <button className="btn blue" disabled={!name.trim() || !note.trim()}>
          <Check />
          Record approval
        </button>
      </form>
    </>
  );
}
