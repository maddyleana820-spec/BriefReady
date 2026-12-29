import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Smartphone } from "lucide-react";
import {
  approvedQuote,
  priced,
  rupees,
  stages,
  totals,
  upiLink,
  type Quote,
} from "./quote";
import { dues } from "./business";
import type { Project } from "./projects";

/** For the payer's own UPI app. BriefReady never touches the money. */
export function Pay({
  quote,
  sum,
  note,
  what,
}: {
  quote: Quote;
  sum: number;
  note: string;
  what: string;
}) {
  const link = upiLink(quote, sum, note);
  const [copied, tell] = useState("");
  return (
    <div className="pay">
      <div className="qr">
        <QRCodeSVG
          value={link}
          size={148}
          marginSize={2}
          title={`UPI code for ${rupees(sum)} to ${quote.upi}`}
        />
      </div>
      <div>
        <strong>
          {what}: {rupees(sum)}
        </strong>
        <p>
          To {quote.payee.trim() || quote.upi} ({quote.upi})
        </p>
        <button
          type="button"
          className="btn"
          onClick={() =>
            navigator.clipboard.writeText(quote.upi).then(
              () => tell("Copied. Paste it in your UPI app."),
              () => tell("Copy was blocked. Type the ID shown above."),
            )
          }
        >
          <Copy /> Copy UPI ID
        </button>
        <span role="status">{copied}</span>
        <small>
          Scan the code from another phone, or copy the ID and enter{" "}
          {rupees(sum)}. Check the name before you pay. BriefReady does not
          handle the money or know if it was paid.
        </small>
      </div>
    </div>
  );
}
export function QuoteTable({ quote }: { quote: Quote }) {
  const t = totals(quote.items, quote.gst);
  return (
    <table className="quote-table">
      <tbody>
        {quote.items.map((x, i) => (
          <tr key={i}>
            <th scope="row">{x.text}</th>
            <td>{rupees(x.amount)}</td>
          </tr>
        ))}
        {quote.gst > 0 && (
          <tr className="soft">
            <th scope="row">GST {quote.gst}%</th>
            <td>{rupees(t.tax)}</td>
          </tr>
        )}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">Total</th>
          <td>{rupees(t.total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
export function Stages({ quote }: { quote: Quote }) {
  return (
    <ol className="stages">
      {stages(quote).map((s) => (
        <li key={s.name} style={{ flexGrow: s.share }}>
          <span>{s.name}</span>
          <strong>{rupees(s.amount)}</strong>
          <small>{s.share}%</small>
        </li>
      ))}
    </ol>
  );
}
/** Which agreed payments have arrived, and whether work can start. */
export function Payments({
  p,
  keep,
}: {
  p: Project;
  keep: (p: Project) => void;
}) {
  const quote = approvedQuote(p);
  const paid = p.paid || [];
  const steps = dues(p);
  if (!priced(quote) || !steps.length) return null;
  const first = steps[0].name === "To start" ? steps[0] : undefined;
  const got = first && paid.find((x) => x.name === first.name);
  return (
    <section className="payments">
      <h3>Payments</h3>
      {first && (
        <p role="status" className={got ? "here" : ""}>
          {got
            ? "Advance received. You can start work."
            : `Wait for the ${rupees(first.amount)} advance before you start work.`}
        </p>
      )}
      {steps.map((s) => {
        const done = paid.find((x) => x.name === s.name);
        return (
          <div className="row" key={s.name}>
            <span>
              <strong>
                {s.name}: {rupees(done?.amount ?? s.amount)}
              </strong>
              <small>
                {done
                  ? "Received " + new Date(done.at).toLocaleDateString()
                  : "Not received yet"}
              </small>
            </span>
            <button
              type="button"
              className="btn"
              onClick={() =>
                keep({
                  ...p,
                  time: Date.now(),
                  paid: done
                    ? paid.filter((x) => x !== done)
                    : [
                        ...paid,
                        {
                          name: s.name,
                          amount: s.amount,
                          at: new Date().toISOString(),
                        },
                      ],
                })
              }
            >
              {done ? (
                "Undo"
              ) : (
                <>
                  <Check /> Mark received
                </>
              )}
            </button>
          </div>
        );
      })}
      <small className="hint">
        Check your bank or UPI app first. BriefReady cannot see payments.
      </small>
    </section>
  );
}
export function PayToggle(props: Parameters<typeof Pay>[0]) {
  const [open, show] = useState(false);
  return open ? (
    <Pay {...props} />
  ) : (
    <button type="button" className="btn" onClick={() => show(true)}>
      <Smartphone /> Show UPI code for {rupees(props.sum)}
    </button>
  );
}
