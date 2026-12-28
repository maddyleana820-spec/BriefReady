import { useEffect, useState } from "react";
import { ArrowLeft, Check, Plus, RefreshCw } from "lucide-react";
import { api, hosted } from "./Account";
import type { Status } from "./analyze";
import { ClientRoom, ReceiptCheck } from "./Client";
import { request } from "./demo";
import { FoldMark } from "./Desk";
import { tabs } from "./model";
import { rupees } from "./quote";
import { here, stateOf, useRoom } from "./room";
import { Stage } from "./Stage";

const slot = "briefready.demo";
/** Both sides of one real client link, with no sign-in. */
export function Demo() {
  const [token, set] = useState(""),
    [error, fail] = useState(""),
    [busy, wait] = useState(false),
    [side, turn] = useState<"client" | "you">("client");
  const { room, error: lost } = useRoom(token, hosted);
  async function begin(fresh = false) {
    fail("");
    if (!hosted)
      return fail(
        "The demo needs the live site: briefready-vercel-ten.vercel.app/#demo",
      );
    try {
      // A reload keeps the same demo.
      const kept = !fresh && JSON.parse(sessionStorage.getItem(slot) || "null");
      if (kept?.expires > Date.now() + 60000) return set(kept.token);
      set("");
      const made = await api<{ token: string; expires: number }>("demo-create");
      sessionStorage.setItem(slot, JSON.stringify(made));
      set(made.token);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again in a moment.");
    }
  }
  useEffect(() => {
    document.title = "Try it as the client — BriefReady";
    void begin();
  }, []);
  async function act(route: string) {
    wait(true);
    fail("");
    try {
      await api(route, { token });
    } catch (e) {
      fail(e instanceof Error ? e.message : "Try again in a moment.");
    } finally {
      wait(false);
    }
  }
  const states =
    room?.live?.states ||
    room?.questions.map((q, i) => stateOf(q, room.answers?.list[i])) ||
    [];
  const files = (room?.files || []).map((f) => ({
    label: f.label,
    status: ((f.q >= 0 && states[f.q]) || f.status) as Status,
    question: room!.questions[f.q] || "",
    quote: "",
    priority: 1,
    a: -1,
    b: -1,
  }));
  const [change] = room?.changes || [];
  return (
    <>
      <div className="room" aria-hidden="true" />
      <div className="screen">
        <div className="screen-scroll">
          <main className="demo">
            <div className="demo-top">
              <a className="brand" href="#home" aria-label="BriefReady home">
                <FoldMark />
                BriefReady
              </a>
              <a className="btn" href="#home">
                <ArrowLeft /> Back to BriefReady
              </a>
            </div>
            <div className="demo-intro">
              <h1>One link, two screens</h1>
              <p>
                Answer a question as the client and watch the freelancer’s stack
                change. This is the real client page, with a made-up gym. It
                deletes itself after two hours.
              </p>
            </div>
            <div className="demo-switch" role="group" aria-label="Screen">
              {(
                [
                  ["client", "The client’s screen"],
                  ["you", "The freelancer’s screen"],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  aria-pressed={side === k}
                  onClick={() => turn(k)}
                >
                  {label}
                </button>
              ))}
            </div>
            {error || lost ? (
              <div className="demo-error">
                <p role="alert">{error || lost}</p>
                <button className="btn" onClick={() => begin(true)}>
                  <RefreshCw /> Start a new demo
                </button>
              </div>
            ) : null}
            <div className="demo-sides" data-side={side}>
              <section
                className="demo-you"
                aria-label="The freelancer’s screen"
              >
                <h2>The freelancer</h2>
                <blockquote>“{request}”</blockquote>
                <Stage
                  rows={files}
                  tab={tabs[0]}
                  selected={-1}
                  filter="All"
                  pick={() => {}}
                  plain
                />
                {room && (
                  <div className="demo-news" aria-live="polite">
                    <p className={here(room) ? "here" : ""}>
                      {room.approval
                        ? `${room.approval.name} approved the brief and the price.`
                        : room.answers
                          ? "New answers from the client."
                          : here(room)
                            ? `The client is on the page: ${states.filter(Boolean).length} of ${room.questions.length} answered.`
                            : "Waiting for the client."}
                    </p>
                    {room.answers && !room.approval && (
                      <>
                        <ul>
                          {room.answers.list.map(
                            (a, i) =>
                              a && (
                                <li key={i}>
                                  {room.questions[i]} <b>{a}</b>
                                </li>
                              ),
                          )}
                        </ul>
                        <button
                          className="btn blue"
                          disabled={busy}
                          onClick={() => act("demo-update")}
                        >
                          <Check /> Add answers to the brief
                        </button>
                      </>
                    )}
                    {room.approval && (
                      <>
                        <ReceiptCheck
                          receipt={room.approval.receipt}
                          brief={room.brief}
                        />
                        {!change && (
                          <>
                            <p>
                              The client now asks for a diet plan section too.
                              Price it instead of doing it free.
                            </p>
                            <button
                              className="btn blue"
                              disabled={busy}
                              onClick={() => act("demo-change")}
                            >
                              <Plus /> Send a {rupees(8000)} change request
                            </button>
                          </>
                        )}
                      </>
                    )}
                    {change && (
                      <p>
                        {change.text}, {rupees(change.total)}:{" "}
                        <b>
                          {change.decision
                            ? change.decision.ok
                              ? "approved by "
                              : "declined by "
                            : "waiting for the client"}
                          {change.decision?.name}
                        </b>
                      </p>
                    )}
                  </div>
                )}
              </section>
              <section className="demo-client" aria-label="The client’s screen">
                {token ? (
                  <ClientRoom token={token} key={token} />
                ) : (
                  !error && <p>Opening the client’s page…</p>
                )}
              </section>
            </div>
            <div className="demo-end">
              <a className="btn blue" href="#home">
                Try it with your own message
              </a>
              <button className="btn" onClick={() => begin(true)}>
                <RefreshCw /> Start over
              </button>
            </div>
          </main>
        </div>
      </div>
    </>
  );
}
