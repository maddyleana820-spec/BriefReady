import { useState, type ReactNode } from "react";
import {
  ArrowRight,
  BellRing,
  Check,
  Copy,
  Download,
  MessageCircle,
  ScanText,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { api } from "./Account";
import { ReceiptCheck } from "./Client";
import {
  after,
  basics,
  between,
  day,
  deliveryText,
  dues,
  kit,
  lastBiller,
  mentions,
  nextNumber,
  nice,
  numberTaken,
  okGstin,
  okNumber,
  overview,
  parts,
  priceIn,
  promised,
  pushFor,
  reminder,
  sampleId,
  taxRows,
  tonesOf,
  wishText,
  worth,
  type Effort,
  type Entry,
  type Invoice,
  type Offer,
  type Party,
  type Push,
  type Said,
  type Signoff,
  type Wish,
} from "./business";
import { downloadInvoice } from "./invoicePdf";
import { nameOf, review, uuid, type Book, type Project } from "./projects";
import { approvedQuote, budget, priced, rupees, totals, work } from "./quote";

const digits = (v: string, max = 1e8) =>
  Math.min(max, +v.replace(/\D/g, "") || 0);
type Props = {
  p: Project;
  book: Book;
  keep: (p: Project) => void;
  /** Open a screen, with words for New review. */
  open: (screen: string, text?: string) => void;
  /** Switch project, staying on this screen or moving to another. */
  pick: (id: string, screen?: string) => void;
  sample: () => void;
  online: boolean;
  say: (v: string) => void;
};
const names: string[] = kit.map(([name]) => name);
export const isBusiness = (screen: string) => names.includes(screen);

/** The seven tools on the home page. */
export function Toolkit({ open }: { open: (screen: string) => void }) {
  return (
    <section className="toolkit" id="toolkit" aria-labelledby="toolkit-title">
      <h2 id="toolkit-title">Run the business side too</h2>
      <div className="toolkit-sides">
        {(
          [
            ["freelancer", "If you do the work"],
            ["owner", "If you hire or run the business"],
          ] as const
        ).map(([side, title]) => (
          <div key={side}>
            <h3>{title}</h3>
            {kit
              .filter(([, , who]) => who === side)
              .map(([name, note]) => (
                <button key={name} onClick={() => open(name)}>
                  <span>
                    <strong>{name}</strong>
                    <small>{note}</small>
                  </span>
                  <ArrowRight />
                </button>
              ))}
          </div>
        ))}
      </div>
    </section>
  );
}
/** The four freelancer tools, inside a project. */
export const ProjectKit = ({ open }: { open: (screen: string) => void }) => (
  <nav className="project-kit" aria-label="Money and delivery">
    {kit
      .filter(([, , who]) => who === "freelancer")
      .map(([name]) => (
        <button key={name} className="btn" onClick={() => open(name)}>
          {name}
        </button>
      ))}
  </nav>
);

function SendText({ text, say }: { text: string; say: (v: string) => void }) {
  return (
    <div className="flex gap-2 flex-wrap mt-4">
      <a
        className="btn blue"
        target="_blank"
        rel="noopener noreferrer"
        href={"https://wa.me/?text=" + encodeURIComponent(text)}
      >
        <MessageCircle /> Send on WhatsApp
      </a>
      <button
        type="button"
        className="btn"
        onClick={() =>
          navigator.clipboard.writeText(text).then(
            () => say("Copied"),
            () => say("Copy was blocked by the browser"),
          )
        }
      >
        <Copy /> Copy
      </button>
    </div>
  );
}
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="tool-field">
      {label}
      {children}
    </label>
  );
}
/** A whole-number box that can be left empty. */
function Num({
  label,
  value,
  set,
  max,
  hint = "0",
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  max?: number;
  hint?: string;
}) {
  return (
    <Field label={label}>
      <input
        inputMode="numeric"
        placeholder={hint}
        value={value || ""}
        onChange={(e) => set(digits(e.target.value, max))}
      />
    </Field>
  );
}
function Which({ p, book, pick }: Pick<Props, "p" | "book" | "pick">) {
  const all = book.projects.filter((x) => x.review.messages.length);
  if (all.length < 2) return null;
  return (
    <Field label="Project">
      <select value={p.id} onChange={(e) => pick(e.target.value)}>
        {all.map((x) => (
          <option key={x.id} value={x.id}>
            {nameOf(x.review)}
          </option>
        ))}
      </select>
    </Field>
  );
}
/** Shown when a project is not far enough along for the tool. */
function Early({ why, p, open, sample }: { why: string } & Props) {
  const next = !p.review.messages.length
    ? "New review"
    : priced(p.quote)
      ? "Client approval"
      : "Quote";
  return (
    <section className="early">
      <p>{why}</p>
      <div className="flex gap-2 flex-wrap">
        <button className="btn blue" onClick={sample}>
          Try it with a sample project
        </button>
        <button className="btn" onClick={() => open(next)}>
          Open {next}
        </button>
      </div>
    </section>
  );
}

export function BusinessTool({ action, ...v }: Props & { action: string }) {
  return (
    <div className="tool-body business">
      {action === "Invoice" ? (
        <Invoices {...v} />
      ) : action === "Is it worth it?" ? (
        <Worth {...v} />
      ) : action === "Payment reminder" ? (
        <Reminders {...v} />
      ) : action === "Delivery sign-off" ? (
        <Delivery {...v} />
      ) : action === "Brief builder" ? (
        <Builder {...v} />
      ) : action === "Compare quotes" ? (
        <Compare {...v} />
      ) : (
        <Overview {...v} />
      )}
    </div>
  );
}

const nobody: Party = { name: "", address: "", gstin: "" };
function Invoices(v: Props) {
  const { p, book, keep, say } = v;
  const list = parts(p),
    free = list.filter((x) => !x.done),
    made = p.invoices || [],
    old = lastBiller(book),
    quote = approvedQuote(p);
  const [chosen, choose] = useState(""),
    [no, number] = useState(() => nextNumber(book, p.id === sampleId)),
    [from, me] = useState<Party>(
      p.bill?.from ||
        old?.from || { ...nobody, name: quote?.payee.trim() || "" },
    ),
    [to, them] = useState<Party>(p.bill?.to || nobody),
    [state, place] = useState(p.bill?.state || ""),
    [sac, code] = useState(p.bill?.sac ?? old?.sac ?? ""),
    [far, move] = useState(p.bill?.across || false),
    [due, until] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  const part = free.find((x) => x.part === chosen) || free[0];
  // Two GST numbers settle it: the first two digits are the state.
  const known = okGstin(from.gstin) && okGstin(to.gstin);
  const across = known ? from.gstin.slice(0, 2) !== to.gstin.slice(0, 2) : far;
  if (!list.length)
    return (
      <>
        <Which {...v} />
        <Early
          {...v}
          why="An invoice uses the price your client approved, so nothing is typed twice. This project has no approved quote yet."
        />
      </>
    );
  const problem = !part
    ? ""
    : !from.name.trim() || !to.name.trim()
      ? "Add your name and the client’s name."
      : !okNumber(no)
        ? "Use up to 16 letters, numbers, - or / for the invoice number."
        : numberTaken(book, no, p.id === sampleId)
          ? "That invoice number is already used."
          : [from.gstin, to.gstin].some((x) => x && !okGstin(x))
            ? "A GSTIN has 15 characters, like 27ABCDE1234F1Z5."
            : part.gst && !from.gstin
              ? `This quote charges ${part.gst}% GST, so the invoice needs your GSTIN.`
              : part.gst && !state.trim()
                ? "Add the client’s state."
                : "";
  async function save(x: Invoice) {
    try {
      await downloadInvoice(x);
      return true;
    } catch {
      fail("The PDF could not be made. Check the details and try again.");
      return false;
    }
  }
  const who = (
    title: string,
    value: Party,
    set: (x: Party) => void,
    required: string,
  ) => (
    <fieldset>
      <legend>{title}</legend>
      <Field label={required}>
        <input
          value={value.name}
          maxLength={100}
          onChange={(e) => set({ ...value, name: e.target.value })}
        />
      </Field>
      <Field label="Address">
        <textarea
          rows={2}
          maxLength={240}
          value={value.address}
          onChange={(e) => set({ ...value, address: e.target.value })}
        />
      </Field>
      <Field label="GSTIN (if registered)">
        <input
          value={value.gstin}
          maxLength={15}
          spellCheck={false}
          onChange={(e) =>
            set({
              ...value,
              gstin: e.target.value.toUpperCase().replace(/[^A-Z\d]/g, ""),
            })
          }
        />
      </Field>
    </fieldset>
  );
  return (
    <>
      <Which {...v} />
      {made.length > 0 && (
        <section className="made">
          <h3>Invoices made</h3>
          {made.map((x) => (
            <div className="row" key={x.id}>
              <span>
                <strong>
                  {x.no}: {rupees(x.total)}
                </strong>
                <small>
                  {x.part === "all" ? "Whole quote" : x.lines[0].text},{" "}
                  {nice(x.day)}
                </small>
              </span>
              <span className="flex gap-2">
                <button className="btn" onClick={() => save(x)}>
                  <Download /> PDF
                </button>
                <button
                  className="btn"
                  aria-label={"Delete invoice " + x.no}
                  onClick={() => {
                    if (
                      confirm(
                        `Delete ${x.no} from this project? If you already sent it, keep it for your records.`,
                      )
                    )
                      keep({
                        ...p,
                        time: Date.now(),
                        invoices: made.filter((y) => y.id !== x.id),
                      });
                  }}
                >
                  <Trash2 />
                </button>
              </span>
            </div>
          ))}
        </section>
      )}
      {!part ? (
        <p>Every agreed payment has an invoice.</p>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (problem || busy) return;
            wait(true);
            fail("");
            const clean = (x: Party) => ({
              name: x.name.trim(),
              address: x.address.trim(),
              gstin: x.gstin,
            });
            const x: Invoice = {
              id: uuid(),
              no,
              day: day(),
              due,
              part: part.part,
              title: nameOf(p.review),
              lines: part.lines,
              gst: part.gst,
              tax: part.tax,
              total: part.total,
              across,
              state: state.trim(),
              sac: sac.trim(),
              from: clean(from),
              to: clean(to),
              upi: quote?.upi || "",
            };
            if (await save(x)) {
              const invoices = [...made, x];
              keep({
                ...p,
                time: Date.now(),
                invoices,
                bill: {
                  from: x.from,
                  to: x.to,
                  state: x.state,
                  sac: x.sac,
                  across: far,
                },
              });
              number(
                nextNumber(
                  {
                    ...book,
                    projects: book.projects.map((y) =>
                      y.id === p.id ? { ...y, invoices } : y,
                    ),
                  },
                  p.id === sampleId,
                ),
              );
              until("");
              say(`Invoice ${no} saved`);
            }
            wait(false);
          }}
        >
          <Field label="Bill for">
            <select value={part.part} onChange={(e) => choose(e.target.value)}>
              {free.map((x) => (
                <option key={x.part} value={x.part}>
                  {x.label}: {rupees(x.total)}
                </option>
              ))}
            </select>
          </Field>
          <table className="quote-table">
            <tbody>
              {part.lines.map((x, i) => (
                <tr key={i}>
                  <th scope="row">{x.text}</th>
                  <td>{rupees(x.amount)}</td>
                </tr>
              ))}
              {taxRows({ ...part, across }).map(([k, n]) => (
                <tr className="soft" key={k}>
                  <th scope="row">{k}</th>
                  <td>{rupees(n)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <th scope="row">Total</th>
                <td>{rupees(part.total)}</td>
              </tr>
            </tfoot>
          </table>
          <div className="pair">
            {who("From you", from, me, "Your name or business")}
            {who("Bill to", to, them, "Client’s name or business")}
          </div>
          <div className="quote-options">
            <Field label="Invoice number">
              <input
                value={no}
                maxLength={16}
                onChange={(e) => number(e.target.value.trim())}
              />
            </Field>
            <Field label="Pay by (optional)">
              <input
                type="date"
                min={day()}
                value={due}
                onChange={(e) => until(e.target.value)}
              />
            </Field>
            {part.gst > 0 && (
              <>
                <Field label="Client’s state">
                  <input
                    value={state}
                    maxLength={40}
                    placeholder="Maharashtra"
                    onChange={(e) => place(e.target.value)}
                  />
                </Field>
                <Field label="SAC code for the service">
                  <input
                    value={sac}
                    maxLength={8}
                    inputMode="numeric"
                    onChange={(e) => code(e.target.value.replace(/\D/g, ""))}
                  />
                </Field>
              </>
            )}
          </div>
          {part.gst > 0 && !known && (
            <label className="attest">
              <input
                type="checkbox"
                checked={far}
                onChange={(e) => move(e.target.checked)}
              />
              My client is in a different state from me, so use IGST
            </label>
          )}
          {(problem || error) && (
            <p role={error ? "alert" : "status"}>{error || problem}</p>
          )}
          <button className="btn blue mt-4" disabled={!!problem || busy}>
            <Download /> {busy ? "Preparing…" : "Save and download PDF"}
          </button>
          <small className="hint">
            {part.gst > 0
              ? "Ask your accountant to check the GST details before you send it."
              : "This quote has no GST, so none is added."}
          </small>
        </form>
      )}
    </>
  );
}

function Worth(v: Props) {
  const { p, keep, say } = v;
  const quote = p.quote || approvedQuote(p);
  const offer = quote
    ? totals(quote.items, 0).net +
      (p.extras || [])
        .filter((x) => x.decision?.ok)
        .reduce((n, x) => n + x.amount, 0)
    : 0;
  const limit = budget(p.review.rows);
  const [price, cost] = useState(offer || limit),
    [e, set] = useState<Effort>(
      p.effort || { hours: 0, extra: 0, costs: 0, tax: 0, target: 0 },
    );
  const r = worth(price, e);
  const edit = (part: Partial<Effort>) => set({ ...e, ...part });
  const short = e.target > 0 && r.perHour < e.target;
  return (
    <>
      <Which {...v} />
      <p>
        {offer
          ? "The price comes from your quote, without GST."
          : limit
            ? "The price starts at the client’s budget."
            : "Enter the price you plan to charge, without GST."}{" "}
        Only you see this.
      </p>
      <div className="quote-options">
        <Num label="Price in ₹" value={price} set={cost} hint="50000" />
        <Num
          label="Hours of work"
          value={e.hours}
          set={(hours) => edit({ hours })}
          max={9999}
          hint="40"
        />
        <Num
          label="Hours for calls and changes"
          value={e.extra}
          set={(extra) => edit({ extra })}
          max={9999}
          hint="8"
        />
        <Num
          label="Costs in ₹ (tools, helpers)"
          value={e.costs}
          set={(costs) => edit({ costs })}
        />
        <Num
          label="Set aside for income tax, %"
          value={e.tax}
          set={(tax) => edit({ tax })}
          max={60}
        />
        <Num
          label="What you want per hour, ₹"
          value={e.target}
          set={(target) => edit({ target })}
          max={1e6}
          hint="800"
        />
      </div>
      <div className="verdict" aria-live="polite">
        {!price || !r.hours ? (
          <p>Add the price and your hours to see what you earn.</p>
        ) : (
          <>
            <strong>{rupees(Math.round(r.perHour))} an hour</strong>
            <p>
              You keep {rupees(Math.round(r.keep))} for {r.hours} hours.{" "}
              {!e.target
                ? "Add what you want per hour to compare."
                : short
                  ? `That is below your ${rupees(e.target)}. Charge at least ${rupees(r.needed)}, or agree on less work.`
                  : `That meets your ${rupees(e.target)}. You could go down to ${rupees(r.needed)}.`}
            </p>
          </>
        )}
      </div>
      <div className="flex gap-2 flex-wrap mt-4">
        {p.review.messages.length > 0 && (
          <button
            className="btn blue"
            disabled={
              !r.hours || JSON.stringify(e) === JSON.stringify(p.effort)
            }
            onClick={() => {
              keep({ ...p, effort: e, time: Date.now() });
              say("Saved with this project");
            }}
          >
            <Check /> Save with this project
          </button>
        )}
        {!r.hours && (
          <button className="btn" onClick={v.sample}>
            Try it with a sample project
          </button>
        )}
      </div>
    </>
  );
}

const sayDue = (d?: string) => {
  if (!d) return "No due date";
  const n = between(d, day());
  return n > 0
    ? `${n} day${n === 1 ? "" : "s"} late`
    : n === 0
      ? "Due today"
      : `Due ${nice(d)}`;
};
function Reminders(v: Props) {
  const { p, keep, say } = v;
  const open = dues(p).filter((x) => !x.paid);
  const late = open.find((x) => x.day && x.day < day());
  const [chosen, choose] = useState(late?.name || ""),
    [push, press] = useState<Push | "">(""),
    [mix, blend] = useState(false),
    [typed, write] = useState<string | null>(null);
  const due = open.find((x) => x.name === chosen) || open[0];
  if (!due)
    return (
      <>
        <Which {...v} />
        {dues(p).length ? (
          <p>Every agreed payment for this project is marked as received.</p>
        ) : (
          <Early
            {...v}
            why="Reminders use the payments your client approved. This project has no approved quote yet."
          />
        )}
      </>
    );
  const tone = push || pushFor(due.day ? between(due.day, day()) : 0);
  const text = typed ?? reminder(p, due, tone, mix);
  return (
    <>
      <Which {...v} />
      <div className="quote-options">
        <Field label="Payment">
          <select
            value={due.name}
            onChange={(e) => {
              choose(e.target.value);
              press("");
              write(null);
            }}
          >
            {open.map((x) => (
              <option key={x.name} value={x.name}>
                {x.name}: {rupees(x.amount)}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Due on">
          <input
            type="date"
            value={due.day || ""}
            onChange={(e) => {
              const days = { ...p.due, [due.name]: e.target.value };
              if (!e.target.value) delete days[due.name];
              keep({ ...p, due: days, time: Date.now() });
              press("");
              write(null);
            }}
          />
        </Field>
      </div>
      <p className="due-now" role="status">
        <strong>{rupees(due.amount)}</strong> {sayDue(due.day)}
      </p>
      <div className="flex gap-2 flex-wrap" role="group" aria-label="Tone">
        {tonesOf.map((k) => (
          <button
            key={k}
            className={"btn" + (tone === k ? " blue" : "")}
            aria-pressed={tone === k}
            onClick={() => {
              press(k);
              write(null);
            }}
          >
            {k}
          </button>
        ))}
        <Field label="Language">
          <select
            value={mix ? "mix" : "en"}
            onChange={(e) => {
              blend(e.target.value === "mix");
              write(null);
            }}
          >
            <option value="en">English</option>
            <option value="mix">Hinglish</option>
          </select>
        </Field>
      </div>
      <Field label="Message">
        <textarea
          rows={6}
          value={text}
          onChange={(e) => write(e.target.value)}
        />
      </Field>
      <SendText text={text} say={say} />
      <small className="hint">
        Check your bank first. Mark a payment as received in Client approval or
        Quote.
      </small>
    </>
  );
}

function Delivery(v: Props) {
  const { p, keep, online, say } = v;
  const all = promised(p),
    past = p.signoffs || [],
    last = past[past.length - 1],
    title = nameOf(p.review);
  const agreed = p.approval || p.versions.some((x) => x.approval);
  const [left, leave] = useState<string[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState("");
  if (!agreed || !all.length)
    return (
      <>
        <Which {...v} />
        <Early
          {...v}
          why="At the end of a job, your client ticks off each promised item and gets a signed receipt. This project is not approved yet, so nothing is promised."
        />
      </>
    );
  const items = all.filter((x) => !left.includes(x));
  const live = online && p.share;
  const ask = (doc: string) =>
    `Hi! The work for ${title} is ready. Please check each item and reply "all done", or tell me what is missing.\n\n${doc.split("\n\n")[1]}`;
  const answer = (s: Signoff, ok: boolean) =>
    keep({
      ...p,
      time: Date.now(),
      signoffs: past.map((x) =>
        x.id === s.id
          ? {
              ...x,
              decision: {
                ok,
                name: "the client (recorded by you)",
                at: new Date().toISOString(),
                receipt: "",
              },
            }
          : x,
      ),
    });
  return (
    <>
      <Which {...v} />
      {last && (
        <section
          className={
            "change " +
            (last.decision ? (last.decision.ok ? "yes" : "no") : "wait")
          }
        >
          <strong>
            {!last.decision
              ? "Waiting for the client to check the work"
              : last.decision.ok
                ? "Everything is signed off"
                : "Something is still missing"}
          </strong>
          <ul>
            {last.items.map((x) => (
              <li key={x}>
                {x}
                {last.decision?.missing?.includes(x) && ": not finished"}
              </li>
            ))}
          </ul>
          {last.decision && (
            <p>
              {last.decision.ok ? "Signed off by " : "Answered by "}
              {last.decision.name},{" "}
              {new Date(last.decision.at).toLocaleString()}
            </p>
          )}
          {last.decision?.receipt && (
            <ReceiptCheck receipt={last.decision.receipt} brief={last.doc} />
          )}
          {!last.decision &&
            (live ? (
              <p>It is on the client’s private page now.</p>
            ) : (
              <>
                <SendText text={ask(last.doc)} say={say} />
                <p className="mt-4">When they reply, record it:</p>
                <div className="flex gap-2 flex-wrap">
                  <button className="btn" onClick={() => answer(last, true)}>
                    <Check /> All done
                  </button>
                  <button className="btn" onClick={() => answer(last, false)}>
                    <X /> Something is missing
                  </button>
                </div>
              </>
            ))}
        </section>
      )}
      {(!last || (last.decision && !last.decision.ok)) && (
        <>
          <fieldset className="ticks">
            <legend>
              {last ? "Send it again when it is fixed" : "What is finished?"}
            </legend>
            {all.map((x) => (
              <label className="attest" key={x}>
                <input
                  type="checkbox"
                  checked={!left.includes(x)}
                  onChange={(e) =>
                    leave(
                      e.target.checked
                        ? left.filter((y) => y !== x)
                        : [...left, x],
                    )
                  }
                />
                {x}
              </label>
            ))}
          </fieldset>
          {left.length > 0 && (
            <p role="status">
              Items you leave out are not signed off. Send them later.
            </p>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className="btn blue mt-4"
            disabled={busy || !items.length}
            onClick={async () => {
              const x: Signoff = {
                id: uuid(),
                items,
                doc: deliveryText(title, items),
                sent: new Date().toISOString(),
              };
              wait(true);
              fail("");
              try {
                if (live)
                  await api("share-change", {
                    token: p.share!.token,
                    id: x.id,
                    doc: x.doc,
                    text: "Delivery sign-off",
                    total: 0,
                    days: 0,
                    items,
                  });
                keep({ ...p, signoffs: [...past, x], time: Date.now() });
                say(live ? "Sent to the client’s page" : "Ready to send");
              } catch (e) {
                fail(e instanceof Error ? e.message : "Try again in a moment.");
              }
              wait(false);
            }}
          >
            <Send /> {live ? "Send to the client’s page" : "Ask the client"}
          </button>
          {!live && (
            <small className="hint">
              With an account and a client link, the client ticks each item on
              their own page and you both get a signed receipt.
            </small>
          )}
        </>
      )}
    </>
  );
}

const empty: Wish = {
  business: "",
  what: "website",
  must: "",
  not: "",
  budget: 0,
  day: "",
  content: "",
  look: "",
  approver: "",
};
const example = (): Wish => ({
  business: "bakery in Pune",
  what: "website",
  must: "Menu page\nOnline ordering\nContact form",
  not: "a chatbot",
  budget: 60000,
  day: after(day(), 45),
  content: "me",
  look: "",
  approver: "Meera",
});
function Builder(v: Props) {
  const [w, set] = useState(empty);
  const edit = (part: Partial<Wish>) => set({ ...w, ...part });
  const text = wishText(w);
  const started = JSON.stringify(w) !== JSON.stringify(empty);
  // Things they said they do not need are already answered.
  const skip = w.not.toLowerCase();
  const rows = started
    ? review([text]).rows.filter(
        (r) =>
          !r.resolved && !(r.quote && skip.includes(r.quote.toLowerCase())),
      )
    : [];
  const open = [
    ...new Set(
      rows
        .filter((r) => r.status !== "Confirmed" && r.question)
        .map((r) => r.question),
    ),
  ];
  return (
    <>
      <p>
        For business owners who want something made. Answer what you can and
        send the brief to any freelancer.
      </p>
      <button className="btn" onClick={() => set(example())}>
        Fill in an example
      </button>
      <div className="quote-options">
        <Field label="Your business">
          <input
            value={w.business}
            maxLength={80}
            placeholder="bakery in Pune"
            onChange={(e) => edit({ business: e.target.value })}
          />
        </Field>
        <Field label="What do you need?">
          <select
            value={w.what}
            onChange={(e) => edit({ what: e.target.value })}
          >
            {[
              "website",
              "mobile app",
              "online store",
              "logo",
              "video",
              "poster",
            ].map((x) => (
              <option key={x} value={x}>
                {x[0].toUpperCase() + x.slice(1)}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <Field label="What must it have? One thing on each line">
        <textarea
          rows={3}
          maxLength={1200}
          value={w.must}
          placeholder={"Menu page\nContact form"}
          onChange={(e) => edit({ must: e.target.value })}
        />
      </Field>
      <Field label="What do you not need? (optional)">
        <input
          value={w.not}
          maxLength={200}
          placeholder="a chatbot"
          onChange={(e) => edit({ not: e.target.value })}
        />
      </Field>
      <div className="quote-options">
        <Num
          label="Budget in ₹"
          value={w.budget}
          set={(budget) => edit({ budget })}
          hint="60000"
        />
        <Field label="When do you need it?">
          <input
            type="date"
            min={day()}
            value={w.day}
            onChange={(e) => edit({ day: e.target.value })}
          />
        </Field>
        <Field label="Who gives the text and photos?">
          <select
            value={w.content}
            onChange={(e) => edit({ content: e.target.value })}
          >
            <option value="">Not decided</option>
            <option value="me">We will</option>
            <option value="you">The freelancer</option>
          </select>
        </Field>
        <Field label="Who gives the final approval?">
          <input
            value={w.approver}
            maxLength={60}
            onChange={(e) => edit({ approver: e.target.value })}
          />
        </Field>
      </div>
      <Field label="A website or design you like (optional)">
        <input
          value={w.look}
          maxLength={160}
          onChange={(e) => edit({ look: e.target.value })}
        />
      </Field>
      {started && (
        <section className="result" aria-live="polite">
          <h3>Your brief</h3>
          <pre>{text}</pre>
          <p>
            {rows.filter((r) => r.status === "Confirmed").length} of{" "}
            {rows.length} details are clear.
            {open.length > 0 && " A freelancer will probably ask:"}
          </p>
          {open.length > 0 && (
            <ul>
              {open.slice(0, 5).map((q) => (
                <li key={q}>{q}</li>
              ))}
            </ul>
          )}
          <SendText text={text} say={v.say} />
          <button
            className="btn mt-4"
            onClick={() => v.open("New review", text)}
          >
            <ScanText /> Open it as a project
          </button>
        </section>
      )}
    </>
  );
}

const blankOffer: Offer = { name: "", price: 0, days: 0, text: "" };
const offers: Offer[] = [
  {
    name: "Riya",
    price: 0,
    days: 30,
    text: "Website with menu page and contact form. Total ₹38,000 plus GST. 50% advance. Online ordering is not included. 2 rounds of changes. Delivery in 30 days.",
  },
  {
    name: "Pixel Point",
    price: 0,
    days: 40,
    text: "Menu page, online ordering with payments, and a contact form. Total ₹55,000 including GST. 40% advance, 30% midway, 30% on delivery. 3 rounds of changes and 1 month of support. Source files are yours. Delivery in 40 days.",
  },
  {
    name: "Dev Kumar",
    price: 0,
    days: 25,
    text: "I will make your bakery website with online ordering and menu page. Price ₹32,000. Ready in 25 days.",
  },
];
const nextSaid: Record<Said, Said> = { yes: "no", no: "", "": "yes" };
function Compare(v: Props) {
  const { p } = v;
  const [needs, want] = useState(() => work(p.review.rows).join("\n")),
    [list, set] = useState<Offer[]>([blankOffer, blankOffer]),
    // Answers changed by hand, by row and quote.
    [fixed, fix] = useState<Record<string, Said>>({});
  const edit = (i: number, part: Partial<Offer>) => {
    set(list.map((x, j) => (i === j ? { ...x, ...part } : x)));
    if (part.text !== undefined) fix({});
  };
  const rows: [string, string | RegExp][] = [
    ...[
      ...new Set(
        needs
          .split("\n")
          .map((x) => x.trim())
          .filter(Boolean),
      ),
    ]
      .slice(0, 20)
      .map((x): [string, string] => [x, x]),
    ...basics,
  ];
  const own = rows.length - basics.length;
  const full = list
    .map((x, i) => ({
      ...x,
      i,
      name: x.name.trim() || "Quote " + (i + 1),
      price: x.price || priceIn(x.text),
    }))
    .filter((x) => x.text.trim());
  const said = (r: number, i: number) =>
    fixed[r + ":" + i] ?? mentions(list[i].text, rows[r][1]);
  const gaps = (i: number, upTo = rows.length) =>
    rows
      .slice(0, upTo)
      .filter((_, r) => said(r, i) !== "yes")
      .map(([k]) => k);
  const cheap = full.filter((x) => x.price).sort((a, b) => a.price - b.price);
  const whole = cheap.find((x) => own > 0 && !gaps(x.i, own).length);
  const ready = full.length > 1;
  const and = (x: string[]) =>
    x.length > 1 ? x.slice(0, -1).join(", ") + " and " + x.at(-1) : x[0];
  return (
    <>
      <p>
        Paste what each freelancer sent. The cheapest quote is often the one
        that leaves something out.
      </p>
      <button
        className="btn"
        onClick={() => {
          want("Menu page\nOnline ordering\nContact form");
          set(offers);
          fix({});
        }}
      >
        Fill in an example
      </button>
      <Field label="What you need, one thing on each line">
        <textarea
          rows={3}
          value={needs}
          maxLength={2000}
          placeholder={"Menu page\nContact form"}
          onChange={(e) => {
            want(e.target.value);
            fix({});
          }}
        />
      </Field>
      <div className="offers">
        {list.map((x, i) => (
          <fieldset key={i}>
            <legend>Quote {i + 1}</legend>
            <Field label="From">
              <input
                value={x.name}
                maxLength={40}
                onChange={(e) => edit(i, { name: e.target.value })}
              />
            </Field>
            <Field label="Their message">
              <textarea
                rows={5}
                maxLength={4000}
                value={x.text}
                onChange={(e) => edit(i, { text: e.target.value })}
              />
            </Field>
            <div className="quote-options">
              <Num
                label="Price in ₹"
                value={x.price || priceIn(x.text)}
                set={(price) => edit(i, { price })}
              />
              <Num
                label="Days"
                value={x.days}
                set={(days) => edit(i, { days })}
                max={999}
              />
            </div>
          </fieldset>
        ))}
      </div>
      {list.length < 3 && (
        <button className="btn" onClick={() => set([...list, blankOffer])}>
          Add a third quote
        </button>
      )}
      {ready && (
        <section className="result">
          <h3>Side by side</h3>
          <p aria-live="polite">
            {cheap[0] &&
              `${cheap[0].name} is the lowest at ${rupees(cheap[0].price)}` +
                (gaps(cheap[0].i, own).length
                  ? `, but does not offer ${and(gaps(cheap[0].i, own))}.`
                  : ".")}{" "}
            {whole &&
              whole !== cheap[0] &&
              `${whole.name} is the lowest that covers everything you need, at ${rupees(whole.price)}.`}
          </p>
          <div
            className="wide"
            tabIndex={0}
            role="region"
            aria-label="Quotes side by side"
          >
            <table className="versus">
              <thead>
                <tr>
                  <td />
                  {full.map((x) => (
                    <th scope="col" key={x.i}>
                      {x.name}
                      <b>{x.price ? rupees(x.price) : "No price"}</b>
                      <small>
                        {x.days ? x.days + " days" : "No days given"}
                      </small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([k], r) => (
                  <tr key={k + r} className={r === own ? "split" : ""}>
                    <th scope="row">{k}</th>
                    {full.map((x) => {
                      const now = said(r, x.i);
                      return (
                        <td key={x.i}>
                          <button
                            className={"said " + (now || "none")}
                            aria-label={`${k}, ${x.name}: ${now === "yes" ? "yes" : now === "no" ? "left out" : "not mentioned"}. Change`}
                            onClick={() =>
                              fix({ ...fixed, [r + ":" + x.i]: nextSaid[now] })
                            }
                          >
                            {now === "yes" ? (
                              <>
                                <Check /> Yes
                              </>
                            ) : now === "no" ? (
                              <>
                                <X /> Left out
                              </>
                            ) : (
                              "Not mentioned"
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <small className="hint">
            This looks for matching words, so it can be wrong. Read each quote,
            and select an answer to correct it.
          </small>
          <h3>Ask before you choose</h3>
          <div className="flex gap-2 flex-wrap">
            {full.map((x) => {
              const miss = gaps(x.i);
              return (
                <button
                  key={x.i}
                  className="btn"
                  disabled={!miss.length}
                  onClick={() =>
                    navigator.clipboard
                      .writeText(
                        `Hi ${x.name}! Before I decide, could you tell me if your quote covers these?\n\n${miss.map((m) => "- " + m).join("\n")}`,
                      )
                      .then(
                        () => v.say("Questions copied"),
                        () => v.say("Copy was blocked by the browser"),
                      )
                  }
                >
                  <Copy />
                  {miss.length
                    ? `Copy ${miss.length} question${miss.length > 1 ? "s" : ""} for ${x.name}`
                    : `${x.name} covers it all`}
                </button>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

function Overview(v: Props) {
  const { book, pick } = v;
  const o = overview(book);
  const list = (title: string, items: Entry[], go: string, act: string) =>
    items.length > 0 && (
      <section>
        <h3>{title}</h3>
        {items.map((x, i) => (
          <div className="row entry" key={i}>
            <span>
              <strong>{x.project}</strong>
              <small>
                {x.what}
                {x.day &&
                  `, ${x.amount ? sayDue(x.day).toLowerCase() : nice(x.day)}`}
              </small>
            </span>
            {x.amount !== undefined && <b>{rupees(x.amount)}</b>}
            {x.amount !== undefined && (
              <button className="btn" onClick={() => pick(x.id, go)}>
                {act === "Remind" && <BellRing />}
                {act}
              </button>
            )}
          </div>
        ))}
      </section>
    );
  return (
    <>
      <dl className="sums">
        {(
          [
            ["Agreed", o.deal],
            ["Received", o.got],
            ["Still owed", o.owed],
            ["Late", o.overdue],
          ] as const
        ).map(([k, n]) => (
          <div key={k} className={k === "Late" && n ? "bad" : ""}>
            <dt>{k}</dt>
            <dd>{rupees(n)}</dd>
          </div>
        ))}
      </dl>
      {list("Late payments", o.late, "Payment reminder", "Remind")}
      {list("Coming up", o.soon, "Payment reminder", "Open")}
      {list(
        "Payments without a due date",
        o.undated,
        "Payment reminder",
        "Set a date",
      )}
      {list("Waiting for approval", o.waiting, "Client approval", "Open")}
      {!o.deal && (
        <section className="early">
          <p>
            Money appears here once a client approves a quote.{" "}
            {o.waiting.length ? "" : "Price a project in Quote to start."}
          </p>
          <button className="btn blue" onClick={v.sample}>
            Try it with a sample project
          </button>
        </section>
      )}
      <small className="hint">
        {o.jobs} project{o.jobs === 1 ? "" : "s"} counted
        {book.projects.some((x) => x.id === sampleId) &&
          ", including the made-up sample"}
        . Payments are the ones you marked as received.
      </small>
    </>
  );
}
