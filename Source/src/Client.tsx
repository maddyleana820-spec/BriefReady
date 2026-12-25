import { useEffect, useRef, useState } from "react";
import {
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
import { nameOf, review, revise, type Project } from "./projects";
import { paper, priced, quoteText, rupees, stages } from "./quote";
import { asks, here, nameFile, stateOf, type Change, type Room } from "./room";
import { sendChange } from "./QuoteTool";
import { Stage } from "./Stage";
import { tabs } from "./model";
import { replyFrom } from "./transfer";
import { Voice } from "./Voice";
const when = (v: string | number) => new Date(v).toLocaleString();
const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Try again in a moment.";
export const clientToken = () =>
  location.hash.match(/^#client=([a-f0-9]{64})$/)?.[1];

/** What the client sees. The token sits after #, so it never reaches server logs. */
export function ClientPage({ token }: { token: string }) {
  const [data, set] = useState<Room>(),
    [answers, write] = useState<string[]>([]),
    [name, sign] = useState(""),
    [agree, tick] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, say] = useState("");
  const known = useRef<Room>(),
    typed = useRef(answers);
  typed.current = answers;
  /** Take the server's copy without losing what is being typed. */
  function receive(v: Room) {
    const old = known.current;
    known.current = v;
    set(v);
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
      receive(await api<Room>("share-read", { token }));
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
    document.title = "Project brief — BriefReady";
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
  return (
    <>
      <div className="room" aria-hidden="true" />
      <div className="screen">
        <div className="screen-scroll">
          <main className="wrap client-page">
            {!data ? (
              <section className="card p-10">
                <h2>
                  {error ? "This link did not open" : "Opening the brief…"}
                </h2>
                {error && (
                  <>
                    <p role="alert">{error}</p>
                    <button className="btn mt-4" onClick={load}>
                      <RefreshCw /> Try again
                    </button>
                  </>
                )}
              </section>
            ) : (
              <>
                {data.changes.map((c) => (
                  <ChangeRequest
                    key={c.id}
                    c={c}
                    known={data.approval?.name || name}
                    busy={busy}
                    decide={(ok, by) =>
                      send(
                        "share-decide",
                        { id: c.id, ok, name: by },
                        ok ? "Change approved." : "Change declined.",
                      )
                    }
                  />
                ))}
                <section className="card">
                  <h1>{data.title}</h1>
                  <p>
                    Shared by {data.owner} on BriefReady. This private link
                    works until {new Date(data.expires).toLocaleDateString()}.
                  </p>
                  {files.length > 0 && !data.approval && (
                    <figure className="client-stage">
                      <Stage
                        rows={files}
                        tab={tabs[0]}
                        selected={-1}
                        filter="All"
                        pick={(i) => {
                          const q = data.files![i]?.q;
                          if (q >= 0)
                            document.getElementById("answer" + q)?.focus();
                        }}
                        plain
                      />
                      <figcaption>
                        Solid files are agreed. Answer a question below and its
                        file turns solid. {data.owner} sees which files are
                        filled in as you type, and your words when you send
                        them.
                      </figcaption>
                    </figure>
                  )}
                  {quote && (
                    <div className="client-quote">
                      <h2>Price</h2>
                      <QuoteTable quote={quote} />
                      <Stages quote={quote} />
                    </div>
                  )}
                  <details open={!quote}>
                    <summary>The full brief</summary>
                    <pre>{data.brief}</pre>
                  </details>
                </section>
                {data.questions.length > 0 && (
                  <form
                    className="card"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send("share-answer", { answers }, "Answers sent.");
                    }}
                  >
                    <h2>Questions for you</h2>
                    <p>
                      Answer what you can. You can change answers until you
                      approve.
                    </p>
                    {data.questions.map((q, i) => (
                      <div className="field" key={q}>
                        <label htmlFor={"answer" + i}>{q}</label>
                        <textarea
                          id={"answer" + i}
                          rows={2}
                          maxLength={1000}
                          disabled={!!data.approval}
                          value={answers[i] || ""}
                          onChange={(e) =>
                            write(
                              answers.map((a, j) =>
                                i === j ? e.target.value : a,
                              ),
                            )
                          }
                        />
                        {!data.approval && (
                          <Voice
                            compact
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
                    ))}
                    {!data.approval && (
                      <button
                        className="btn blue mt-4"
                        disabled={busy || !answers.some((a) => a.trim())}
                      >
                        {data.answers ? "Send updated answers" : "Send answers"}
                      </button>
                    )}
                  </form>
                )}
                {data.approval ? (
                  <section className="card">
                    <h2>
                      <ShieldCheck /> Approved
                    </h2>
                    <p>
                      {data.approval.name} approved this brief on{" "}
                      {when(data.approval.at)}.
                    </p>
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
                    <p>
                      If your answers change the project, wait for the update to
                      appear on this page before you approve.
                    </p>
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
              </>
            )}
          </main>
        </div>
      </div>
    </>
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
  decide: (ok: boolean, name: string) => void;
}) {
  const [name, sign] = useState(known);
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
    [failed, fail] = useState("");
  const error = failed || problem;
  const brief = paper(p);
  const token = p.share?.token;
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
    const questions = p.review.questions
      .filter((q) => q.checked && q.text.trim())
      .slice(0, 30)
      .map((q) => q.text.trim());
    try {
      const made = await api<{ token: string }>("share-create", {
        title: nameOf(p.review),
        brief,
        questions,
        files: p.review.rows
          .filter((r) => !r.resolved)
          .slice(0, 120)
          .map((r) => ({
            label: nameFile(r).slice(0, 400),
            status: r.status,
            q: r.status === "Confirmed" ? -1 : questions.indexOf(asks(r)),
          })),
        quote: priced(p.quote) ? p.quote : null,
        token,
      });
      const kept = made.token === token;
      if (token && !kept) {
        await api("share-revoke", { token }).catch(() => {});
        for (const x of p.extras || [])
          if (!x.decision) await sendChange(p, x, made.token);
      }
      keep({ ...p, share: { token: made.token, brief }, time: Date.now() });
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
              <p role="status" className={here(data) ? "here" : ""}>
                {here(data)
                  ? `The client is on the page: ${data!.live!.states.filter(Boolean).length} of ${data!.questions.length} questions answered.`
                  : "Waiting for the client. This updates by itself."}
              </p>
            )
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {(!url || stale || error) && (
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
