// One shared view of a client link: the client's page and the freelancer's
// project read the same record, so both stacks change together.
import { useEffect, useRef, useState } from "react";
import { analyze, type Finding, type Status } from "./analyze";
import { api } from "./Account";
import type { Quote } from "./quote";
import { replyFrom } from "./transfer";

export type Change = {
  id: string;
  doc: string;
  text: string;
  total: number;
  days: number;
  decision: { ok: boolean; name: string; at: string; receipt: string } | null;
};
export type Room = {
  title: string;
  brief: string;
  questions: string[];
  files?: { label: string; status: Status; q: number }[];
  quote?: Quote | null;
  owner: string;
  expires: number;
  now: number;
  answers: { list: string[]; at: string } | null;
  approval: { name: string; at: string; receipt: string } | null;
  live: { states: string[]; at: number } | null;
  changes: Change[];
};
export const asks = (r: Finding) =>
  r.question || "Could you clarify “" + r.quote + "”?";
/** Several findings can be features, so those show what the client asked for. */
export const nameFile = (r: Finding) =>
  ["Feature", "Deliverable"].includes(r.label) && r.quote
    ? r.quote[0].toUpperCase() + r.quote.slice(1)
    : r.label;
/** Blank, a definite answer, or one the rules still find vague. */
export function stateOf(question: string, answer = ""): "" | Status {
  if (!answer.trim()) return "";
  const rows = analyze(replyFrom([question], [answer])).filter((r) => r.quote);
  return rows.length && rows.every((r) => r.status === "Unclear")
    ? "Unclear"
    : "Confirmed";
}
export const here = (room?: Room) =>
  !!room?.live && room.now - room.live.at < 12000;
/** The freelancer's findings, with files filled in as the client answers. */
export function withLive(rows: Finding[], room?: Room, applied?: string) {
  if (!room || room.approval) return rows;
  if (room.answers && room.answers.at === applied) return rows;
  const states =
    room.live?.states ||
    room.questions.map((q, i) => stateOf(q, room.answers?.list[i]));
  let changed = false;
  const next = rows.map((r) => {
    const state =
      r.resolved || r.status === "Confirmed"
        ? ""
        : states[room.questions.indexOf(asks(r))];
    if (!state || state === r.status) return r;
    changed = true;
    return { ...r, status: state as Status };
  });
  return changed ? next : rows;
}
/** Watches a link while the page is open. */
export function useRoom(token: string | undefined, on: boolean) {
  const [room, set] = useState<Room>(),
    [error, fail] = useState("");
  const seen = useRef("");
  useEffect(() => {
    set(undefined);
    fail("");
    seen.current = "";
    if (!token || !on) return;
    let live = true,
      busy = false;
    const read = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const v = await api<Room>("share-read", { token });
        if (!live) return;
        // Only redraw when something other than the clock changed.
        const same = JSON.stringify({
          ...v,
          now: 0,
          live: v.live?.states,
          here: here(v),
        });
        if (same !== seen.current) set(v);
        seen.current = same;
        fail("");
      } catch (e) {
        if (live)
          fail(e instanceof Error ? e.message : "Try again in a moment.");
      } finally {
        busy = false;
      }
    };
    void read();
    const id = setInterval(read, 3000);
    document.addEventListener("visibilitychange", read);
    return () => {
      live = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", read);
    };
  }, [token, on]);
  return { room, error };
}
