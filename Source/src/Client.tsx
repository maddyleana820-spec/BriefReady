import { useEffect, useRef, useState } from "react";
import {
  BellRing,
  Check,
  Copy,
  Link2,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
  X,
} from "lucide-react";
import { api } from "./Account";
import { PayToggle, QuoteTable, Stages } from "./Money";
import { review, revise, type Project } from "./projects";
import { paper, quoteText, rupees, stages } from "./quote";
import { here, stateOf, type Change, type Room } from "./room";
import { sendChange } from "./QuoteTool";
import { Stage } from "./Stage";
import { tabs } from "./model";
import { replyFrom } from "./transfer";
import { hinglish } from "./hinglish";
import { packet } from "./packet";
import { canSpeak, languages, Voice } from "./Voice";
const when = (v: string | number) => new Date(v).toLocaleString();
const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Try again in a moment.";
export const clientToken = () =>
  location.hash.match(/^#client=([a-f0-9]{64})$/)?.[1];

/** What the client sees. The token sits after #, so it never reaches server logs. */
export function ClientPage({ token }: { token: string }) {
  useEffect(() => {
    document.title = "Project brief — BriefReady";
  }, []);
  return (
    <>
      <div className="room" aria-hidden="true" />
      <div className="screen">
        <div className="screen-scroll">
          <main className="wrap">
            <ClientRoom token={token} />
          </main>
        </div>
      </div>
    </>
  );
}
const tongues = "briefready.questionLanguage";
/** The page itself, also shown beside the freelancer's view in the demo. */
export function ClientRoom({ token }: { token: string }) {
  const [data, set] = useState<Room>(),
    [answers, write] = useState<string[]>([]),
    [name, sign] = useState(""),
    [agree, tick] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, say] = useState(""),
    [tongue, talk] = useState<string>(languages[0][0]),
    [mix, blend] = useState(() => {
      try {
        return localStorage.getItem(tongues) === "mix";
      } catch {
        return false;
      }
    });
  const known = useRef<Room>(),
    typed = useRef(answers);
  typed.current = answers;
  /** Take the server's copy without losing what is being typed. */
  function receive(v: Room) {
    const old = known.current;
    known.current = v;
    set(v);
    if (
      old &&
      v.changes.some(
        (c) => !c.decision && !old.changes.some((o) => o.id === c.id),
      )
    ) {
      say("A new request needs your answer");
      requestAnimationFrame(() =>
        document
          .querySelector(".change-card:not(.yes, .no)")
          ?.scrollIntoView({ block: "center" }),
      );
    }
    if (!old) write(v.answers?.list || v.questions.map(() => ""));
    else if (
      old.brief !== v.brief ||
      old.questions.join() !== v.questions.join()
    ) {
      write(
        v.questions.map((q) => typed.current[old.questions.indexOf(q)] || ""),
      );
      tick(false);
      say("The brief was just updated");
    }
  }
  async function load() {
    fail("");
    try {
      receive(await api<Room>("share-read", { token, client: true }));
    } catch (e) {
      fail(reason(e));
    }
  }
  const states = data
    ? data.questions.map((q, i) => stateOf(q, answers[i]))
    : [];
  const shown = states.join();
  useEffect(() => {
    if (!known.current) return;
    // Say which files are filled in, and pick up updates from the freelancer.
    let live = true;
    const beat = async () => {
      if (document.hidden) return;
      const now = known.current!;
      try {
        const v = await (
          states.length === now.questions.length && !now.approval
            ? api<Room>("share-live", { token, states })
            : api<Room>("share-read", { token })
        ).catch(() => api<Room>("share-read", { token }));
        if (live) receive(v);
      } catch {}
    };
    const soon = setTimeout(beat, 350),
      id = setInterval(beat, 4000);
    return () => {
      live = false;
      clearTimeout(soon);
      clearInterval(id);
    };
  }, [shown, !data, !!data?.approval]);
  useEffect(() => {
    void load();
  }, []);
  async function send(route: string, body: object, done: string) {
    if (busy) return;
    wait(true);
    fail("");
    say("");
    try {
      const v = await api<Partial<Room>>(route, { token, ...body });
      if (known.current) receive({ ...known.current, ...v });
      say(done);
    } catch (e) {
      fail(reason(e));
    } finally {
      wait(false);
    }
  }
  // Show a price table only when it says exactly what the signed wording says.
  const quote =
    data?.quote && data.brief.endsWith("\n\n" + quoteText(data.quote))
      ? data.quote
      : null;
  const files = (data?.files || []).map((f) => ({
    label: f.label,
    status: (f.q >= 0 && states[f.q]) || f.status,
    question: data!.questions[f.q] || "",
    quote: "",
    priority: 1,
    a: -1,
    b: -1,
  }));
  const [first] = quote ? stages(quote) : [];
  const filled = data
    ? data.questions.filter((_, i) => answers[i]?.trim()).length
    : 0;
  const of = data?.questions.length || 0;
  // What is typed now, and what the freelancer already has.
  const unsent =
    !!data &&
    data.questions.some(
      (_, i) =>
        (answers[i] || "").trim() !== (data.answers?.list[i] || "").trim(),
    );
  const ask = (q: string) => (mix ? hinglish(q) : q);
  if (!data)
    return (
      <div className="client-page">
        <section className="card p-10">
          <h2>{error ? "This link did not open" : "Opening the brief…"}</h2>
          {error && (
            <>
              <p role="alert">{error}</p>
              <button className="btn mt-4" onClick={load}>
                <RefreshCw /> Try again
              </button>
            </>
          )}
        </section>
      </div>
    );
  const open = !data.approval;
  return (
    <div className="client-page">
      {data.changes.map((c) => (
        <ChangeRequest
          key={c.id}
          c={c}
          known={data.approval?.name || name}
          busy={busy}
          decide={(ok, by, missing) =>
            send(
              "share-decide",
              { id: c.id, ok, name: by, missing },
              missing
                ? ok
                  ? "Work signed off."
                  : "Sent. " + data.owner + " can see what is missing."
                : ok
                  ? "Change approved."
                  : "Change declined.",
            )
          }
        />
      ))}
      <section className="card client-head">
        <h1>{data.title}</h1>
        <p>
          {!open
            ? data.changes.some((c) => !c.decision)
              ? `${data.owner} has your approval of the brief. One request above needs your answer.`
              : `${data.owner} has your approval. Nothing else to do here.`
            : of
              ? `${data.owner} needs ${of === 1 ? "one answer" : of + " short answers"} from you, then your approval. No account needed.`
              : `${data.owner} needs your approval. No account needed.`}
        </p>
      </section>
      {of > 0 && (
        <form
          className="card client-asks"
          onSubmit={(e) => {
            e.preventDefault();
            void send(
              "share-answer",
              { answers },
              `Answers sent to ${data.owner}.`,
            );
          }}
        >
          <div className="row">
            <h2>Questions for you</h2>
            {open && (
              <label className="tongue">
                <span>Questions in</span>
                <select
                  value={mix ? "mix" : "en"}
                  onChange={(e) => {
                    const on = e.target.value === "mix";
                    blend(on);
                    try {
                      localStorage.setItem(tongues, on ? "mix" : "en");
                    } catch {}
                  }}
                >
                  <option value="en">English</option>
                  <option value="mix">Hinglish</option>
                </select>
              </label>
            )}
          </div>
          <div className="asked">
            <b aria-live="polite">
              {filled} of {of} answered
            </b>
            <i aria-hidden="true">
              <i style={{ transform: `scaleX(${filled / of})` }} />
            </i>
          </div>
          {open && canSpeak() && (
            <label className="tongue">
              <span>Prefer to speak? Use the microphone in</span>
              <select value={tongue} onChange={(e) => talk(e.target.value)}>
                {languages.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          )}
          {data.questions.map((q, i) => (
            <div className="field" key={q}>
              <label htmlFor={"answer" + i}>{ask(q)}</label>
              <div className="answer">
                <textarea
                  id={"answer" + i}
                  rows={1}
                  maxLength={1000}
                  disabled={!open}
                  value={answers[i] || ""}
                  onChange={(e) =>
                    write(
                      data.questions.map((_, j) =>
                        i === j ? e.target.value : answers[j] || "",
                      ),
                    )
                  }
                />
                {open && (
                  <Voice
                    compact
                    tongue={tongue}
                    value={answers[i] || ""}
                    onText={(v) =>
                      write((list) =>
                        data.questions.map((_, j) =>
                          i === j ? v.slice(0, 1000) : list[j] || "",
                        ),
                      )
                    }
                  />
                )}
              </div>
              {open && states[i] === "Unclear" && (
                <small className="vague">
                  A little more detail would help here.
                </small>
              )}
            </div>
          ))}
          {open && (
            <button
              className="btn blue mt-4"
              disabled={busy || !filled || (!!data.answers && !unsent)}
            >
              {!data.answers
                ? "Send answers"
                : unsent
                  ? "Send updated answers"
                  : "Answers sent"}
            </button>
          )}
        </form>
      )}
      <section className="card">
        <h2>The brief</h2>
        {quote && (
          <div className="client-quote">
            <h3>Price</h3>
            <QuoteTable quote={quote} />
            <Stages quote={quote} />
          </div>
        )}
        <details open={!quote}>
          <summary>Read the full brief</summary>
          <pre>{data.brief}</pre>
        </details>
        {files.length > 0 && open && (
          <figure className="client-stage">
            <Stage
              rows={files}
              tab={tabs[0]}
              selected={-1}
              filter="All"
              pick={(i) => {
                const q = data.files![i]?.q;
                if (q >= 0) document.getElementById("answer" + q)?.focus();
              }}
              plain
            />
            <figcaption>
              Solid files are agreed. Answer a question and its file turns
              solid. {data.owner} sees which files are filled in as you type,
              and your words when you send them.
            </figcaption>
          </figure>
        )}
      </section>
      {data.approval ? (
        <section className="card">
          <h2>
            <ShieldCheck /> Approved
          </h2>
          <p>
            {data.approval.name} approved this brief on {when(data.approval.at)}
            .
          </p>
          <ReceiptCheck receipt={data.approval.receipt} brief={data.brief} />
          {quote && quote.upi && first.name === "To start" && (
            <PayToggle
              quote={quote}
              sum={first.amount}
              what={first.name}
              note={data.title}
            />
          )}
        </section>
      ) : (
        <form
          className="card"
          onSubmit={(e) => {
            e.preventDefault();
            void send(
              "share-approve",
              { name, agree, brief: data.brief },
              "Brief approved.",
            );
          }}
        >
          <h2>Approve this brief</h2>
          {unsent && filled > 0 ? (
            <p className="warning" role="status">
              You have answers that are not sent. Send them first, so{" "}
              {data.owner} can add them to the brief.
            </p>
          ) : data.answers ? (
            <p className="warning" role="status">
              {data.owner} has your answers but has not added them to the brief
              yet. Wait for the update if they change the project.
            </p>
          ) : of > 0 ? (
            <p className="warning" role="status">
              {of === 1 ? "One question is" : of + " questions are"} still open.
              You can approve now, but those points stay undecided.
            </p>
          ) : (
            <p>Every question is answered. Read the brief, then approve it.</p>
          )}
          <label className="tool-field">
            Your full name
            <input
              required
              maxLength={100}
              autoComplete="name"
              value={name}
              onChange={(e) => sign(e.target.value)}
            />
          </label>
          <label className="attest">
            <input
              required
              type="checkbox"
              checked={agree}
              onChange={(e) => tick(e.target.checked)}
            />
            I approve the full brief
            {quote &&
              ` and the total of ${rupees(stages(quote).reduce((n, s) => n + s.amount, 0))}`}
            , exactly as shown above.
          </label>
          <button
            className="btn blue mt-4"
            disabled={busy || !agree || !name.trim()}
          >
            <Check /> Approve brief
          </button>
        </form>
      )}
      <p className="client-foot">
        Private link from {data.owner}, made with BriefReady. It works until{" "}
        {new Date(data.expires).toLocaleDateString()}.
      </p>
      <div role="status">
        {note && (
          <div className="toast">
            <Check />
            {note}
          </div>
        )}
      </div>
      {error && (
        <p role="alert" className="warning">
          {error}
        </p>
      )}
    </div>
  );
}

export function ReceiptCheck({
  receipt,
  brief,
}: {
  receipt: string;
  brief: string;
}) {
  const [state, set] = useState("");
  return (
    <p>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          set("Checking…");
          try {
            const r = await api<{ valid: boolean }>("receipt", {
              receipt,
              brief,
            });
            set(
              r.valid
                ? "Valid: the signed receipt matches this exact wording."
                : "Not valid: the receipt does not match this wording.",
            );
          } catch (e) {
            set(reason(e));
          }
        }}
      >
        <ShieldCheck /> Verify receipt
      </button>{" "}
      <span role="status">{state}</span>
    </p>
  );
}

function ChangeRequest({
  c,
  known,
  busy,
  decide,
}: {
  c: Change;
  known: string;
  busy: boolean;
  decide: (ok: boolean, name: string, missing?: string[]) => void;
}) {
  const [name, sign] = useState(known),
    [done, tick] = useState<string[]>([]);
  if (c.items) {
    const missing = c.items.filter((x) => !done.includes(x));
    if (c.decision)
      return (
        <section
          className={"card change-card " + (c.decision.ok ? "yes" : "no")}
        >
          <h2>
            {c.decision.ok ? <ShieldCheck /> : <X />}{" "}
            {c.decision.ok ? "Work signed off" : "Work not finished"}
          </h2>
          <p>
            {c.decision.name}{" "}
            {c.decision.ok
              ? `signed off all ${c.items.length} items`
              : "said this is missing: " + c.decision.missing?.join(", ")}{" "}
            on {when(c.decision.at)}.
          </p>
          {c.decision.ok && (
            <ReceiptCheck receipt={c.decision.receipt} brief={c.doc} />
          )}
        </section>
      );
    return (
      <form
        className="card change-card"
        onSubmit={(e) => {
          e.preventDefault();
          decide(!missing.length, name, missing);
        }}
      >
        <p>The work is ready</p>
        <h2>Tick each item that is finished</h2>
        <fieldset className="ticks">
          <legend>Delivered work</legend>
          {c.items.map((x) => (
            <label className="attest" key={x}>
              <input
                type="checkbox"
                checked={done.includes(x)}
                onChange={(e) =>
                  tick(
                    e.target.checked
                      ? [...done, x]
                      : done.filter((y) => y !== x),
                  )
                }
              />
              {x}
            </label>
          ))}
        </fieldset>
        <label className="tool-field">
          Your full name
          <input
            required
            maxLength={100}
            autoComplete="name"
            value={name}
            onChange={(e) => sign(e.target.value)}
          />
        </label>
        <button
          className={"btn mt-4" + (missing.length ? "" : " blue")}
          disabled={busy || !name.trim()}
        >
          {missing.length ? <X /> : <Check />}
          {missing.length
            ? `Say ${missing.length === 1 ? "1 item is" : missing.length + " items are"} missing`
            : "Sign off the work"}
        </button>
      </form>
    );
  }
  if (c.decision)
    return (
      <section className={"card change-card " + (c.decision.ok ? "yes" : "no")}>
        <h2>
          {c.decision.ok ? <ShieldCheck /> : <X />} {c.text}
        </h2>
        <p>
          {c.decision.name} {c.decision.ok ? "approved" : "declined"} this
          change for {rupees(c.total)} on {when(c.decision.at)}.
        </p>
      </section>
    );
  return (
    <form
      className="card change-card"
      onSubmit={(e) => {
        e.preventDefault();
        decide(true, name);
      }}
    >
      <p>Extra work to approve</p>
      <h2>
        {c.text} <b>{rupees(c.total)}</b>
      </h2>
      <pre>{c.doc}</pre>
      <label className="tool-field">
        Your full name
        <input
          required
          maxLength={100}
          autoComplete="name"
          value={name}
          onChange={(e) => sign(e.target.value)}
        />
      </label>
      <div className="flex gap-2 flex-wrap mt-4">
        <button className="btn blue" disabled={busy || !name.trim()}>
          <Check /> Approve {rupees(c.total)}
        </button>
        <button
          type="button"
          className="btn"
          disabled={busy || !name.trim()}
          onClick={() => decide(false, name)}
        >
          No, leave it out
        </button>
      </div>
    </form>
  );
}

const trade = "briefready.business";
/** A short nudge for whatever the client has not done yet. */
function reminder(room: Room | undefined, title: string, url: string) {
  const left = room?.questions.length || 0;
  return (
    (!room?.opened
      ? `Hi! A quick reminder to look at the brief for ${title}.`
      : left && !room.answers
        ? `Hi! Could you answer ${left === 1 ? "one question" : left + " short questions"} about ${title}? I need them before I start.`
        : `Hi! The brief for ${title} is ready for your approval.`) +
    " It takes about two minutes and needs no account: " +
    url
  );
}
/** The freelancer's side: send the link, watch for answers, record approval. */
export function ClientLink({
  p,
  keep,
  commit,
  online,
  say,
  room: data,
  problem,
}: {
  p: Project;
  keep: (p: Project) => void;
  commit: (p: Project) => void;
  online: boolean;
  say: (v: string) => void;
  room?: Room;
  problem: string;
}) {
  const [busy, wait] = useState(false),
    [failed, fail] = useState(""),
    [by, call] = useState(() => {
      try {
        return p.share?.by ?? localStorage.getItem(trade) ?? "";
      } catch {
        return "";
      }
    });
  const error = failed || problem;
  const brief = paper(p);
  const token = p.share?.token;
  const renamed = !!p.share && (p.share.by || "") !== by.trim();
  const stale = !!p.share && p.share.brief !== brief;
  const url = token && location.origin + location.pathname + "#client=" + token;
  if (!online)
    return (
      <section className="tool-body">
        <h3>Send it to the client</h3>
        <p>
          Sign in to create a private link where your client can answer
          questions and approve the brief.
        </p>
      </section>
    );
  async function create() {
    wait(true);
    fail("");
    try {
      localStorage.setItem(trade, by.trim());
    } catch {}
    try {
      const made = await api<{ token: string }>("share-create", {
        ...packet(p),
        by: by.trim(),
        token,
      });
      const kept = made.token === token;
      if (token && !kept) {
        await api("share-revoke", { token }).catch(() => {});
        for (const x of p.extras || [])
          if (!x.decision) await sendChange(p, x, made.token);
      }
      keep({
        ...p,
        share: { token: made.token, brief, by: by.trim() },
        time: Date.now(),
      });
      say(kept ? "The client’s page is updated" : "Client link ready");
    } catch (e) {
      fail(reason(e));
    } finally {
      wait(false);
    }
  }
  const fresh = data?.answers && data.answers.at !== p.share?.applied;
  return (
    <section className="tool-body">
      <h3>
        <Link2 /> Client link
      </h3>
      {!data?.approval && (
        <label className="tool-field">
          Your business name, shown to the client
          <input
            maxLength={80}
            placeholder="Your username is shown if this is empty"
            value={by}
            onChange={(e) => call(e.target.value)}
          />
        </label>
      )}
      {!url ? (
        <p>
          Your client opens a private page, answers the selected questions and
          approves the brief. No account needed.
        </p>
      ) : (
        <>
          <label className="tool-field">
            Private link. Anyone who has it can answer and approve.
            <input readOnly value={url} onFocus={(e) => e.target.select()} />
          </label>
          <div className="flex gap-2 flex-wrap my-4">
            <button
              type="button"
              className="btn"
              onClick={() =>
                navigator.clipboard.writeText(url).then(
                  () => say("Link copied"),
                  () => fail("Copy was blocked. Select the link and copy it."),
                )
              }
            >
              <Copy /> Copy link
            </button>
            <a
              className="btn"
              target="_blank"
              rel="noopener noreferrer"
              href={
                "https://wa.me/?text=" +
                encodeURIComponent("Please review the project brief: " + url)
              }
            >
              <MessageCircle /> WhatsApp
            </a>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={async () => {
                try {
                  await api("share-revoke", { token });
                  keep({ ...p, share: undefined, time: Date.now() });
                  say("Link turned off");
                } catch (e) {
                  fail(reason(e));
                }
              }}
            >
              Turn off
            </button>
          </div>
          {data?.answers && (
            <section className="risk">
              <strong>Client answers · {when(data.answers.at)}</strong>
              {data.questions.map(
                (q, i) =>
                  data.answers!.list[i] && (
                    <p key={i}>
                      {q}
                      <br />
                      <b>{data.answers!.list[i]}</b>
                    </p>
                  ),
              )}
              {fresh && (
                <button
                  type="button"
                  className="btn blue"
                  onClick={() => {
                    const messages = [
                      ...p.review.messages,
                      replyFrom(data.questions, data.answers!.list),
                    ];
                    if (messages.join("\n\n").length > 15000)
                      return fail(
                        "This project has reached 15,000 characters.",
                      );
                    commit({
                      ...revise(
                        p,
                        review(
                          messages,
                          p.preset,
                          p.review.title,
                          p.review.rows,
                        ),
                        "Before client answers",
                      ),
                      share: { ...p.share!, applied: data.answers!.at },
                    });
                  }}
                >
                  Add answers to the brief
                </button>
              )}
            </section>
          )}
          {data?.approval ? (
            <section className="risk">
              <strong>
                {data.approval.name} approved · {when(data.approval.at)}
              </strong>
              {stale ? (
                <p>
                  The brief changed after this approval, so it covers the
                  earlier wording. Price extra work under Quote, or send the
                  updated brief for a new approval.
                </p>
              ) : (
                <button
                  type="button"
                  className="btn blue"
                  onClick={() =>
                    commit({
                      ...p,
                      approval: {
                        name: data.approval!.name,
                        channel: "Client link",
                        note: "Approved by the client on their private page.",
                        at: data.approval!.at,
                        receipt: data.approval!.receipt,
                      },
                      time: Date.now(),
                    })
                  }
                >
                  <ShieldCheck /> Record verified approval
                </button>
              )}
            </section>
          ) : (
            !error && (
              <div className="waiting">
                <p role="status" className={here(data) ? "here" : ""}>
                  {here(data)
                    ? `The client is on the page: ${data!.live!.states.filter(Boolean).length} of ${data!.questions.length} questions answered.`
                    : data?.opened
                      ? `Opened ${when(data.opened)}${data.live ? ", last seen " + when(data.live.at) : ""}. This updates by itself.`
                      : "Not opened yet. This updates by itself."}
                </p>
                {!here(data) && data && (
                  <a
                    className="btn"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(reminder(data, data.title, url))
                    }
                  >
                    <BellRing /> Remind on WhatsApp
                  </a>
                )}
              </div>
            )
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {(!url || stale || error || (renamed && !data?.approval)) && (
        <button
          type="button"
          className="btn blue"
          disabled={busy}
          onClick={create}
        >
          <Link2 />{" "}
          {url
            ? data?.approval
              ? "Create a new link"
              : "Update the client’s page"
            : "Create client link"}
        </button>
      )}
    </section>
  );
}
