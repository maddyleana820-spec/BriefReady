import { useMemo } from "react";
import { fresh } from "../benchmark/fresh";
import { mark } from "../benchmark/heldout";

/** Runs the rules on messages they were not written for, and shows every miss. */
export function Accuracy() {
  const result = useMemo(() => mark(fresh), []);
  const share = (n: number, of: number) =>
    of ? Math.round((100 * n) / of) + "%" : "–";
  const { found, facts, traps, held, misses, wrong } = result;
  return (
    <div className="accuracy">
      <p>
        These {fresh.length} messages were written and locked before the last
        rule changes, and the rules were not changed to fit them. The check runs
        now, in your browser, with the same rules your projects use.
      </p>
      <dl>
        <div>
          <dt>Real requests it confirmed</dt>
          <dd>
            {found} of {facts} <small>{share(found, facts)}</small>
          </dd>
        </div>
        <div>
          <dt>Traps it did not fall for</dt>
          <dd>
            {held} of {traps} <small>{share(held, traps)}</small>
          </dd>
        </div>
      </dl>
      <p className="hint">
        A trap is something the client mentions but does not want, already has,
        or a price or date that is not theirs.
      </p>
      <h3>Wrongly confirmed ({wrong.length})</h3>
      <p>
        These are the costly mistakes. Check every solid file before you quote.
      </p>
      <ul>
        {wrong.map((x) => (
          <li key={x.text + x.what}>
            “{x.text}” <small>Confirmed “{x.what}”</small>
          </li>
        ))}
      </ul>
      <h3>Not confirmed ({misses.length})</h3>
      <p>It asks a question here, or finds nothing.</p>
      <ul>
        {misses.map((x) => (
          <li key={x.text + x.what}>
            “{x.text}” <small>Did not confirm “{x.what}”</small>
          </li>
        ))}
      </ul>
      <p className="hint">
        The messages were written by AI for this test, in English and Hinglish.
        They are not real client chats, so real results will differ.
      </p>
    </div>
  );
}
