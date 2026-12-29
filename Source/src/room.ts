// One shared view of a client link: the client's page and the freelancer's
// project read the same record, so both stacks change together.
import { asked, decide } from "./decide";
import { useEffect, useRef, useState } from "react";
import { analyze, type Finding, type Status } from "./analyze";
import { api } from "./Account";
import type { Quote } from "./quote";
import { asks, type File } from "./packet";
import { replyFrom } from "./transfer";
export { asks, nameFile } from "./packet";

export type Change = {
  id: string;
  doc: string;
  text: string;
  total: number;
  days: number;
  /** Finished work to tick off. Such a request has no price. */
  items?: string[];
  decision: {
    ok: boolean;
    name: string;
    at: string;
    receipt: string;
    missing?: string[];
  } | null;
};
export type Room = {
  title: string;
  brief: string;
  questions: string[];
  files?: File[];
  quote?: Quote | null;
  owner: string;
  /** When the client's page was first opened. */
  opened: number | null;
  expires: number;
  now: number;
  answers: { list: string[]; at: string } | null;
  approval: { name: string; at: string; receipt: string } | null;
  live: { states: string[]; at: number } | null;
  changes: Change[];
};
/** Blank, a definite answer, or one the rules still find vague. */
export function stateOf(question: string, answer = ""): "" | Status {
  if (!answer.trim()) return "";
  const said = replyFrom([question], [answer]);
  const work = asked(question),
    at = said.toLowerCase().indexOf(work.toLowerCase());
  if (work && at >= 0 && decide(said, at, at + work.length)) return "Confirmed";
  const rows = analyze(said).filter((r) => r.quote);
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
