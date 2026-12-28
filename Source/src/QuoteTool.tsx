import { useState } from "react";
import {
  Check,
  Copy,
  IndianRupee,
  MessageCircle,
  Plus,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { api } from "./Account";
import { ReceiptCheck } from "./Client";
import { Payments, PayToggle, QuoteTable, Stages } from "./Money";
import { nameOf, report, revise, type Project } from "./projects";
import {
  agreed,
  approvedQuote,
  budget,
  extraText,
  extraTotal,
  okUpi,
  plans,
  priced,
  rupees,
  spread,
  stages,
  taxes,
  totals,
  work,
  type Extra,
  type Plan,
  type Quote,
} from "./quote";

const whole = (v: string) => Math.min(1e8, Math.max(0, Math.round(+v) || 0));
function draft(p: Project): Quote {
  if (p.quote) return p.quote;
  const found = work(p.review.rows);
  return {
    items: (found.length ? found : ["Project work"]).map((text) => ({
      text,
      amount: 0,
    })),
    gst: 0,
    plan: "Half now, half on delivery",
    payee: "",
    upi: "",
  };
}
/** Sends a priced change to the client's page. */
export const sendChange = (p: Project, x: Extra, token: string) =>
  api("share-change", {
    token,
    id: x.id,
    doc: extraText(nameOf(p.review), x),
    text: x.text,
    total: extraTotal(x),
    days: x.days,
  });

export function QuoteTool({
  p,
  keep,
  online,
  open,
  say,
}: {
  p: Project;
  keep: (p: Project) => void;
  online: boolean;
  open: (v: string) => void;
  say: (v: string) => void;
}) {
  const accepted = approvedQuote(p);
  const settled = p.approval || p.versions.some((v) => v.approval);
  const [q, set] = useState(() => draft(p)),
    [again, rewrite] = useState(false);
  const t = totals(q.items, q.gst),
    limit = budget(p.review.rows);
  const clean = JSON.stringify(q) === JSON.stringify(p.quote);
  const bad = q.upi && !okUpi(q.upi);
  const item = (i: number, part: Partial<Quote["items"][0]>) =>
    set({
      ...q,
      items: q.items.map((x, j) => (i === j ? { ...x, ...part } : x)),
    });
  return (
    <div className="tool-body quote-tool">
      {settled && <Changes p={p} keep={keep} online={online} say={say} />}
      {settled && !again ? (
        <section>
          <h3>Approved quote</h3>
          {priced(accepted) ? (
            <>
              <QuoteTable quote={accepted} />
              <Stages quote={accepted} />
              {accepted.upi && (
                <PayToggle
                  quote={accepted}
                  sum={stages(accepted)[0].amount}
                  what={stages(accepted)[0].name}
                  note={nameOf(p.review)}
                />
              )}
            </>
          ) : (
            <p>The client approved the brief without a quote.</p>
          )}
          <button
            type="button"
            className="btn mt-4"
            onClick={() => rewrite(true)}
          >
            Write a new quote
          </button>
        </section>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            keep({
              ...(p.approval ? revise(p, p.review) : p),
              quote: { ...q, upi: q.upi.trim() },
              time: Date.now(),
            });
            say(priced(q) ? "Quote saved" : "Draft quote saved");
            if (priced(q) && online) open("Client approval");
          }}
        >
          <p>
            Only confirmed work is listed. The client approves the brief and
            these prices together.
          </p>
          <fieldset className="quote-items">
            <legend>Work and prices</legend>
            {q.items.map((x, i) => (
              <div key={i}>
                <input
                  aria-label={"Item " + (i + 1)}
                  value={x.text}
                  maxLength={160}
                  onChange={(e) => item(i, { text: e.target.value })}
                />
                <label>
                  <IndianRupee aria-hidden />
                  <input
                    aria-label={"Price of " + (x.text || "item " + (i + 1))}
                    inputMode="numeric"
                    value={x.amount || ""}
                    placeholder="0"
                    onChange={(e) =>
                      item(i, {
                        amount: whole(e.target.value.replace(/\D/g, "")),
                      })
                    }
                  />
                </label>
                <button
                  type="button"
                  aria-label={"Remove " + (x.text || "item " + (i + 1))}
                  disabled={q.items.length < 2}
                  onClick={() =>
                    set({ ...q, items: q.items.filter((_, j) => j !== i) })
                  }
                >
                  <Trash2 />
                </button>
              </div>
            ))}
          </fieldset>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              className="btn"
              disabled={q.items.length > 29}
              onClick={() =>
                set({ ...q, items: [...q.items, { text: "", amount: 0 }] })
              }
            >
              <Plus /> Add item
            </button>
            {limit >= 1000 && (
              <button
                type="button"
                className="btn"
                onClick={() =>
                  set({
                    ...q,
                    items: spread(
                      q.items,
                      Math.floor(limit / (1 + q.gst / 100) / 100) * 100,
                    ),
                  })
                }
              >
                Split the {rupees(limit)} budget
              </button>
            )}
          </div>
          <div className="quote-options">
            <label className="tool-field">
              GST
              <select
                value={q.gst}
                onChange={(e) => set({ ...q, gst: +e.target.value })}
              >
                {taxes.map((n) => (
                  <option key={n} value={n}>
                    {n ? n + "%" : "Not charged"}
                  </option>
                ))}
              </select>
            </label>
            <label className="tool-field">
              Payments
              <select
                value={q.plan}
                onChange={(e) => set({ ...q, plan: e.target.value as Plan })}
              >
                {Object.keys(plans).map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label className="tool-field">
              Your UPI ID (optional)
              <input
                value={q.upi}
                maxLength={98}
                placeholder="name@bank"
                autoCapitalize="none"
                spellCheck={false}
                aria-invalid={!!bad}
                onChange={(e) => set({ ...q, upi: e.target.value.trim() })}
              />
            </label>
            <label className="tool-field">
              Name shown to the payer
              <input
                value={q.payee}
                maxLength={60}
                onChange={(e) => set({ ...q, payee: e.target.value })}
              />
            </label>
          </div>
          {bad && <p role="alert">A UPI ID looks like name@bank.</p>}
          <div className="quote-total" aria-live="polite">
            <span>Total{q.gst ? ` with ${q.gst}% GST` : ""}</span>
            <strong>{rupees(t.total)}</strong>
            {limit > 0 && t.total > 0 && (
              <small>
                {t.total > limit
                  ? `${rupees(t.total - limit)} over the client’s ${rupees(limit)} budget`
                  : `Within the client’s ${rupees(limit)} budget`}
              </small>
            )}
          </div>
          {t.total > 0 && <Stages quote={q} />}
          {priced(q) && q.upi && (
            <PayToggle
              quote={q}
              sum={stages(q)[0].amount}
              what={stages(q)[0].name}
              note={nameOf(p.review)}
            />
          )}
          <button className="btn blue mt-4" disabled={!!bad || clean}>
            <Check />
            {clean
              ? "Quote saved"
              : priced(q)
                ? online
                  ? "Save and send for approval"
                  : "Save quote"
                : "Save draft"}
          </button>
          {!priced(q) && !bad && (
            <small className="hint">
              Price every item to include the quote in the brief.
            </small>
          )}
        </form>
      )}
    </div>
  );
}

function Changes({
  p,
  keep,
  online,
  say,
}: {
  p: Project;
  keep: (p: Project) => void;
  online: boolean;
  say: (v: string) => void;
}) {
  const extras = p.extras || [];
  const waiting = report(p).sources.filter(
    (s) => !extras.some((x) => x.source === s.label),
  );
  const total = agreed(p);
  return (
    <section>
      <Payments p={p} keep={keep} />
      <h3>Paid changes</h3>
      {waiting.map((s) => (
        <PriceChange
          key={s.label}
          p={p}
          source={s}
          {...{ keep, online, say }}
        />
      ))}
      {!waiting.length && !extras.length && (
        <p>
          When a client reply adds work, it appears here so you can price it
          before you agree.
        </p>
      )}
      {extras.map((x) => {
        const doc = extraText(nameOf(p.review), x);
        return (
          <section
            key={x.id}
            className={
              "change " + (x.decision ? (x.decision.ok ? "yes" : "no") : "wait")
            }
          >
            <div className="row">
              <strong>{x.text}</strong>
              <b>{rupees(extraTotal(x))}</b>
            </div>
            <p role="status">
              {!x.decision
                ? online && p.share
                  ? "Sent. Waiting for the client to answer on their page."
                  : "Waiting for the client."
                : (x.decision.ok ? "Approved by " : "Declined by ") +
                  x.decision.name +
                  ", " +
                  new Date(x.decision.at).toLocaleString()}
              {x.days > 0 && ` Adds ${x.days} day${x.days > 1 ? "s" : ""}.`}
            </p>
            {x.decision?.receipt && (
              <ReceiptCheck receipt={x.decision.receipt} brief={doc} />
            )}
            {!x.decision && (
              <div className="flex gap-2 flex-wrap">
                {!(online && p.share) && (
                  <>
                    <a
                      className="btn"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={"https://wa.me/?text=" + encodeURIComponent(doc)}
                    >
                      <MessageCircle /> WhatsApp
                    </a>
                    <button
                      type="button"
                      className="btn"
                      onClick={() =>
                        navigator.clipboard.writeText(doc).then(
                          () => say("Change request copied"),
                          () => say("Copy was blocked by the browser"),
                        )
                      }
                    >
                      <Copy /> Copy
                    </button>
                    {[true, false].map((ok) => (
                      <button
                        key={"" + ok}
                        type="button"
                        className="btn"
                        onClick={() =>
                          keep({
                            ...p,
                            time: Date.now(),
                            extras: extras.map((y) =>
                              y.id === x.id
                                ? {
                                    ...y,
                                    decision: {
                                      ok,
                                      name: "the client (recorded by you)",
                                      at: new Date().toISOString(),
                                      receipt: "",
                                    },
                                  }
                                : y,
                            ),
                          })
                        }
                      >
                        {ok ? <Check /> : <X />}
                        {ok ? "They agreed" : "They declined"}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </section>
        );
      })}
      {total > 0 && (
        <div className="quote-total">
          <span>Agreed total</span>
          <strong>{rupees(total)}</strong>
          <small>The approved quote plus approved changes.</small>
        </div>
      )}
    </section>
  );
}
function PriceChange({
  p,
  source,
  keep,
  online,
  say,
}: {
  p: Project;
  source: { label: string; quote: string; message: string };
  keep: (p: Project) => void;
  online: boolean;
  say: (v: string) => void;
}) {
  const [amount, cost] = useState(0),
    [days, add] = useState(0),
    [text, write] = useState(
      source.quote[0].toUpperCase() + source.quote.slice(1),
    ),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const gst = approvedQuote(p)?.gst || 0;
  const live = online && p.share;
  return (
    <form
      className="change ask"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const x: Extra = {
          id: crypto.randomUUID(),
          source: source.label,
          text: text.trim(),
          quote: source.message,
          amount,
          days,
          gst,
          sent: new Date().toISOString(),
        };
        wait(true);
        fail("");
        try {
          if (live) await sendChange(p, x, p.share!.token);
          keep({ ...p, extras: [...(p.extras || []), x], time: Date.now() });
          say(live ? "Sent to the client’s page" : "Change priced");
        } catch (e) {
          fail(e instanceof Error ? e.message : "Try again in a moment.");
          wait(false);
        }
      }}
    >
      <blockquote>“{source.message}”</blockquote>
      <label className="tool-field">
        Extra work
        <input
          required
          maxLength={160}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
      </label>
      <div className="quote-options">
        <label className="tool-field">
          Price in ₹{gst ? ` (before ${gst}% GST)` : ""}
          <input
            required
            inputMode="numeric"
            placeholder="8000"
            value={amount || ""}
            onChange={(e) => cost(whole(e.target.value.replace(/\D/g, "")))}
          />
        </label>
        <label className="tool-field">
          Extra days
          <input
            inputMode="numeric"
            placeholder="0"
            value={days || ""}
            onChange={(e) =>
              add(Math.min(365, whole(e.target.value.replace(/\D/g, ""))))
            }
          />
        </label>
      </div>
      {error && <p role="alert">{error}</p>}
      <button className="btn blue" disabled={busy || !amount || !text.trim()}>
        <Send />
        {live ? "Send to the client’s page" : "Price this change"}
      </button>
    </form>
  );
}
