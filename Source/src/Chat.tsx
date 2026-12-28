import { useEffect, useRef, useState } from "react";
import { MessageCircleQuestion, Plus, SendHorizontal, X } from "lucide-react";
import { api, hosted } from "./Account";
import {
  answer,
  facts,
  starters,
  uncovered,
  type Doubt,
  type Hint,
  type Reply,
} from "./helper";
import { nameOf, type Project } from "./projects";
import { Voice } from "./Voice";
type Entry = Reply & { from: "you" | "rules" | "ai" };
const choice = "briefready.ai";
const saved = () => {
  try {
    return localStorage.getItem(choice) === "on";
  } catch {
    return false;
  }
};

/** Ask about the open project. Rules answer by default; Claude is opt-in. */
export function Chat({
  p,
  add,
  doubt,
  say,
}: {
  p: Project;
  /** Adds a detail to the review. False when it was not possible. */
  add: (h: Hint) => boolean;
  /** Turns a confirmed detail back into a question. */
  doubt: (quote: string) => boolean;
  say: (v: string) => void;
}) {
  const [open, show] = useState(false),
    [able, allow] = useState(false),
    [ai, use] = useState(saved),
    [text, write] = useState(""),
    [busy, wait] = useState(false),
    [log, set] = useState<Entry[]>([]);
  const end = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null),
    opener = useRef<HTMLButtonElement>(null),
    project = useRef(p.id);
  project.current = p.id;
  useEffect(() => set([]), [p.id]);
  useEffect(() => {
    if (!open) return;
    box.current?.focus();
    if (hosted)
      api<{ on: boolean }>("ai").then(
        (r) => allow(r.on),
        () => allow(false),
      );
  }, [open]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [log, busy]);
  const smart = able && ai;
  const has = p.review.messages.some((m) => m.trim());
  async function ask(q: string) {
    if (busy || !q.trim()) return;
    write("");
    const past = log.slice(-8);
    const put = (e: Entry) => {
      if (project.current === p.id) set((l) => [...l, e]);
    };
    put({ from: "you", answer: q.trim(), quotes: [] });
    if (!smart || !has) return put({ from: "rules", ...answer(q, p) });
    wait(true);
    const body = { messages: p.review.messages, facts: facts(p) };
    try {
      if (q === starters[1]) {
        const r = await api<{
          off?: boolean;
          items?: Hint[];
          doubts?: Doubt[];
        }>("find", body);
        if (!r.items) throw Error();
        const known = uncovered(p);
        const doubts = (r.doubts || []).filter((d) =>
          p.review.rows.some(
            (x) =>
              !x.resolved && x.status === "Confirmed" && x.quote === d.quote,
          ),
        );
        put({
          from: "ai",
          answer: r.items.length
            ? "Claude found these details in the client’s own words. Add the ones you agree with."
            : known.length
              ? "Claude found nothing else to add. The rules did not use these words:"
              : "Claude found nothing the rules missed.",
          quotes: r.items.length ? [] : known.map((x) => x.quote),
          hints: r.items,
          doubts,
        });
      } else {
        const r = await api<{ off?: boolean } & Reply>("chat", {
          ...body,
          question: q.trim().slice(0, 1000),
          history: past.map((e) => ({
            role: e.from === "you" ? "user" : "assistant",
            content: e.answer,
          })),
        });
        if (!r.answer) throw Error();
        put({ from: "ai", answer: r.answer, quotes: r.quotes });
      }
    } catch (e) {
      const why = e instanceof Error && e.message;
      const r = answer(q, p);
      put({
        ...r,
        from: "rules",
        answer:
          (why || "Claude could not answer just now.") +
          " From the built-in rules:\n" +
          r.answer,
      });
    } finally {
      wait(false);
    }
  }
  function close() {
    show(false);
    opener.current?.focus();
  }
  return (
    <>
      <button
        ref={opener}
        className="chat-open"
        aria-label="Ask about this project"
        title="Ask about this project"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <MessageCircleQuestion />
        <span>Ask</span>
      </button>
      {open && (
        <section
          className="chat"
          role="dialog"
          aria-label="Ask about this project"
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          <div className="row">
            <div>
              <h2>Ask BriefReady</h2>
              <small>{has ? nameOf(p.review) : "No project open"}</small>
            </div>
            <button aria-label="Close chat" onClick={close}>
              <X />
            </button>
          </div>
          <div className="chat-log" role="log" tabIndex={0} aria-label="Chat">
            {!log.length && (
              <p>
                Ask about this client’s messages. Every quote comes from their
                own words.
              </p>
            )}
            {log.map((e, i) => (
              <div key={i} className={"bubble " + e.from}>
                {e.from !== "you" && (
                  <small>
                    {e.from === "ai" ? "Claude AI" : "Built-in rules"}
                  </small>
                )}
                <p>{e.answer}</p>
                {e.quotes.map((q) => (
                  <blockquote key={q}>“{q}”</blockquote>
                ))}
                {e.hints?.map((h) => (
                  <div className="hint-row" key={h.quote}>
                    <span>
                      “{h.quote}”
                      {!h.clear && h.question && <small>{h.question}</small>}
                    </span>
                    <button
                      className="btn"
                      aria-label={"Add “" + h.quote + "” to the review"}
                      onClick={() => {
                        if (!add(h)) return;
                        set((l) =>
                          l.map((x, j) =>
                            i === j
                              ? {
                                  ...x,
                                  hints: x.hints?.filter((y) => y !== h),
                                }
                              : x,
                          ),
                        );
                      }}
                    >
                      <Plus /> Add
                    </button>
                  </div>
                ))}
                {!!e.doubts?.length && (
                  <p>Claude is not sure the client asked for these:</p>
                )}
                {e.doubts?.map((d) => (
                  <div className="hint-row" key={d.quote}>
                    <span>
                      “{d.quote}”<small>{d.reason}</small>
                    </span>
                    <button
                      className="btn"
                      aria-label={"Mark “" + d.quote + "” unclear"}
                      onClick={() => {
                        if (!doubt(d.quote)) return;
                        set((l) =>
                          l.map((x, j) =>
                            i === j
                              ? {
                                  ...x,
                                  doubts: x.doubts?.filter((y) => y !== d),
                                }
                              : x,
                          ),
                        );
                      }}
                    >
                      Mark unclear
                    </button>
                  </div>
                ))}
                {e.from !== "you" && /\n1\. /.test(e.answer) && (
                  <button
                    className="btn"
                    onClick={() =>
                      navigator.clipboard.writeText(e.answer).then(
                        () => say("Copied"),
                        () => say("Copy was blocked by the browser"),
                      )
                    }
                  >
                    Copy message
                  </button>
                )}
              </div>
            ))}
            {busy && <p className="thinking">Reading the messages…</p>}
            <div ref={end} />
          </div>
          <div className="chips">
            {starters.map((q) => (
              <button key={q} disabled={busy} onClick={() => ask(q)}>
                {q}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void ask(text);
            }}
          >
            <textarea
              ref={box}
              rows={2}
              maxLength={1000}
              aria-label="Your question"
              placeholder="Ask about the budget, dates or extra work"
              value={text}
              onChange={(e) => write(e.target.value)}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  void ask(text);
                }
              }}
            />
            <button
              className="btn blue"
              aria-label="Send question"
              disabled={busy || !text.trim()}
            >
              <SendHorizontal />
            </button>
          </form>
          <Voice compact value={text} onText={write} />
          {able ? (
            <label className="ai-choice">
              <input
                type="checkbox"
                checked={ai}
                onChange={(e) => {
                  use(e.target.checked);
                  try {
                    localStorage.setItem(choice, e.target.checked ? "on" : "");
                  } catch {}
                }}
              />
              <span>
                Use Claude AI. This sends your question and this project’s
                messages to Anthropic, which may keep them for 30 days.
              </span>
            </label>
          ) : (
            <small className="chat-note">
              Answers come from the built-in rules and stay in this browser.
            </small>
          )}
        </section>
      )}
    </>
  );
}
