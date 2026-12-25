import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Smartphone } from "lucide-react";
import { rupees, stages, totals, upiLink, type Quote } from "./quote";

/** Opens the payer's own UPI app. BriefReady never touches the money. */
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
        <a className="btn" href={link}>
          <Smartphone /> Open UPI app
        </a>
        <small>
          Scan with any UPI app and check the name before you pay. BriefReady
          does not handle the money or know if it was paid.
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
