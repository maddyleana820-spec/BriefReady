import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  MessageCircle,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { api } from "./Account";
import { format } from "./model";
import { nameOf, review, revise, type Project } from "./projects";
import { replyFrom } from "./transfer";
type Shared = {
  title: string;
  brief: string;
  questions: string[];
  owner: string;
  expires: number;
  answers: { list: string[]; at: string } | null;
  approval: { name: string; at: string; receipt: string } | null;
};
const when = (v: string | number) => new Date(v).toLocaleString();
const reason = (e: unknown) =>
  e instanceof Error ? e.message : "Try again in a moment.";
export const clientToken = () =>
  location.hash.match(/^#client=([a-f0-9]{64})$/)?.[1];

/** What the client sees. The token sits after #, so it never reaches server logs. */
export function ClientPage({ token }: { token: string }) {
  const [data, set] = useState<Shared>(),
    [answers, write] = useState<string[]>([]),
    [name, sign] = useState(""),
    [agree, tick] = useState(false),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [note, say] = useState("");
  async function load() {
    fail("");
    try {
      const v = await api<Shared>("share-read", { token });
      set(v);
      write(v.answers?.list || v.questions.map(() => ""));
    } catch (e) {
      fail(reason(e));
    }
  }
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
      const v = await api<Partial<Shared>>(route, { token, ...body });
      set((d) => d && { ...d, ...v });
      say(done);
    } catch (e) {
      fail(reason(e));
    } finally {
      wait(false);
    }
  }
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
                <section className="card">
                  <h1>{data.title}</h1>
                  <p>
                    Shared by {data.owner} on BriefReady. This private link
                    works until {new Date(data.expires).toLocaleDateString()}.
                  </p>
                  <pre>{data.brief}</pre>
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
                      <label className="field" key={i}>
                        {q}
                        <textarea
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
                      </label>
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
                  </section>
                ) : (
                  <form
                    className="card"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void send(
                        "share-approve",
                        { name, agree },
                        "Brief approved.",
                      );
                    }}
                  >
                    <h2>Approve this brief</h2>
                    <p>
                      If your answers change the project, wait for an updated
                      link before you approve.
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
                      I approve the brief exactly as shown above.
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
                ? "Valid: the signed receipt matches this brief."
                : "Not valid: the receipt does not match this brief.",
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

/** The freelancer's side: send the link, watch for answers, record approval. */
export function ClientLink({
  p,
  keep,
  commit,
  online,
  say,
}: {
  p: Project;
  keep: (p: Project) => void;
  commit: (p: Project) => void;
  online: boolean;
  say: (v: string) => void;
}) {
  const [data, set] = useState<Shared>(),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const brief = format(p.review, "Concise chat", "Draft brief");
  const token = p.share?.token;
  const stale = !!p.share && p.share.brief !== brief;
  const url = token && location.origin + location.pathname + "#client=" + token;
  useEffect(() => {
    set(undefined);
    fail("");
    if (!token || !online) return;
    let live = true;
    const read = () =>
      api<Shared>("share-read", { token }).then(
        (v) => {
          if (!live) return;
          set(v);
          fail("");
        },
        (e) => {
          if (live) fail(reason(e));
        },
      );
    void read();
    const id = setInterval(read, 5000);
    return () => {
      live = false;
      clearInterval(id);
    };
  }, [token, online]);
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
      const made = await api<{ token: string }>("share-create", {
        title: nameOf(p.review),
        brief,
        questions: p.review.questions
          .filter((q) => q.checked && q.text.trim())
          .slice(0, 30)
          .map((q) => q.text.trim()),
      });
      if (token) await api("share-revoke", { token }).catch(() => {});
      keep({ ...p, share: { token: made.token, brief }, time: Date.now() });
      say("Client link ready");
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
                        review(messages, p.preset, p.review.title),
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
                  The brief changed after this link was sent, so this approval
                  covers the earlier wording. Send the updated brief.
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
              <p role="status">
                Waiting for the client. Checks every 5 seconds.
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
          <Link2 /> {url ? "Send updated brief" : "Create client link"}
        </button>
      )}
    </section>
  );
}
