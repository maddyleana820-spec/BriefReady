import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Plus, SendHorizontal, Sparkles, X } from "lucide-react";
import { api, hosted } from "./Account";
import {
  facts,
  starters,
  uncovered,
  type Doubt,
  type Hint,
  type Reply,
} from "./helper";
import { firsts, guide, hello, pasted, reply, type Said } from "./briefly";
import { terms, type Maker } from "./maker";
import { nameOf, type Project } from "./projects";
import { Voice } from "./Voice";
type Entry = Said & { from: "you" | "rules" | "ai" };
const choice = "briefready.ai";
const saved = (key: string) => {
  let was: string | null = null;
  try {
    was = localStorage.getItem(key);
  } catch {}
  // On unless this person turned it off. The notice sits by the message box.
  // Sending a client's messages to Gemini is the exception: that starts off.
  return was === null ? key === choice : was === "on";
};

/** Briefly, the website's own assistant. Claude answers when the site has it and it is not turned off; otherwise the rules do. */
export function Chat({
  p,
  open,
  show,
  go,
  add,
  doubt,
  say,
}: {
  p: Project;
  open: boolean;
  show: (v: boolean) => void;
  /** Opens one of the website's tools. */
  go: (action: string, text?: string) => void;
  /** Adds a detail to the review. False when it was not possible. */
  add: (h: Hint) => boolean;
  /** Turns a confirmed detail back into a question. */
  doubt: (quote: string) => boolean;
  say: (v: string) => void;
}) {
  const [by, allow] = useState<Maker>(),
    [picks, use] = useState<Record<string, boolean>>({}),
    [text, write] = useState(""),
    [busy, wait] = useState(false),
    [log, set] = useState<Entry[]>([]);
  const end = useRef<HTMLDivElement>(null),
    box = useRef<HTMLTextAreaElement>(null),
    opener = useRef<HTMLElement | null>(null),
    project = useRef(p.id);
  project.current = p.id;
  useEffect(() => set([]), [p.id]);
  useEffect(() => {
    if (!open) return;
    opener.current = document.activeElement as HTMLElement | null;
    box.current?.focus();
    if (hosted)
      api<{ on: boolean; by?: Maker }>("ai").then(
        (r) => allow(r.on ? r.by || "Claude" : undefined),
        () => allow(undefined),
      );
  }, [open]);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" });
  }, [log, busy]);
  const has = p.review.messages.some((m) => m.trim());
  const key = by === "Gemini" && has ? choice + ".project" : choice;
  const ai = picks[key] ?? saved(key);
  const smart = by && ai;
  async function ask(q: string) {
    if (busy || !q.trim()) return;
    write("");
    // A client message pasted here was only for the rules, so it stays here.
    const past = log
      .filter((e) => e.from !== "you" || !pasted(e.answer))
      .slice(-8);
    const put = (e: Entry) => {
      if (project.current === p.id) set((l) => [...l, e]);
    };
    put({ from: "you", answer: q.trim(), quotes: [] });
    if (!smart || pasted(q)) return put({ from: "rules", ...reply(q, p) });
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
            ? by +
              " found these details in the client’s own words. Add the ones you agree with."
            : known.length
              ? by +
                " found nothing else to add. The rules did not use these words:"
              : by + " found nothing the rules missed.",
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
        put({
          from: "ai",
          answer: r.answer,
          quotes: r.quotes,
          steps: guide(q, p)?.steps,
        });
      }
    } catch (e) {
      const why = e instanceof Error && e.message;
      const r = reply(q, p);
      put({
        ...r,
        from: "rules",
        answer:
          (why || by + " could not answer just now.") +
          " From the built-in rules:\n" +
          r.answer,
      });
    } finally {
      wait(false);
    }
  }
  function close() {
    show(false);
    // The side button is hidden until the chat is gone.
    requestAnimationFrame(() => opener.current?.focus());
  }
  return (
    <>
      <button
        className="chat-open"
        aria-label="Ask Briefly"
        title="Ask Briefly"
        aria-expanded={open}
        onClick={() => show(!open)}
      >
        <Sparkles />
        <span>Ask Briefly</span>
      </button>
      {open && (
        <section
          className="chat"
          role="dialog"
          aria-label="Ask Briefly"
          onKeyDown={(e) => e.key === "Escape" && close()}
        >
          <div className="row">
            <div>
              <h2>Ask Briefly</h2>
              <small>{has ? nameOf(p.review) : "Your brief assistant"}</small>
            </div>
            <button aria-label="Close chat" onClick={close}>
              <X />
            </button>
          </div>
          <div className="chat-log" role="log" tabIndex={0} aria-label="Chat">
            <div className="bubble rules">
              <small>Briefly</small>
              <p>{hello(p)}</p>
            </div>
            {log.map((e, i) => (
              <div key={i} className={"bubble " + e.from}>
                {e.from !== "you" && (
                  <small>
                    {e.from === "ai" ? `Briefly, with ${by} AI` : "Briefly"}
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
                  <p>{by} is not sure the client asked for these:</p>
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
                {!!e.steps?.length && (
                  <div className="steps">
                    {e.steps.map((x) => (
                      <button
                        key={x.label}
                        className="btn"
                        onClick={() => {
                          show(false);
                          go(x.action, x.text);
                        }}
                      >
                        {x.label} <ArrowUpRight />
                      </button>
                    ))}
                  </div>
                )}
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
            {busy && <p className="thinking">Briefly is thinking…</p>}
            <div ref={end} />
          </div>
          <div className="chips">
            {(has ? starters : firsts).map((q) => (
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
              maxLength={15000}
              aria-label="Your question"
              placeholder="Ask anything, or paste a client message"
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
          {by ? (
            <label className="ai-choice">
              <input
                type="checkbox"
                checked={ai}
                onChange={(e) => {
                  use({ ...picks, [key]: e.target.checked });
                  try {
                    localStorage.setItem(key, e.target.checked ? "on" : "");
                  } catch {}
                }}
              />
              <span>
                Use {by} AI. This sends your question
                {has && " and this project’s messages"} {terms[by]}
              </span>
            </label>
          ) : (
            <small className="chat-note">
              Briefly uses built-in rules, not AI. It can miss things.
            </small>
          )}
        </section>
      )}
    </>
  );
}
