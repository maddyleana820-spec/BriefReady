import { useEffect, useRef, useState } from "react";
import { Mail, Search } from "lucide-react";
import { api, hosted } from "./Account";
import { bodyOf, header, plain, type Part } from "./email";

const scope = "https://www.googleapis.com/auth/gmail.readonly";
type Message = { id: string; snippet: string; payload: Part };
type Access = { token: string; until: number };

// Kept in memory only: closing or reloading the page forgets it.
let access: Access | null = null;
let ready: Promise<string> | undefined;
const clientId = () =>
  (ready ||= hosted
    ? api<{ id?: string }>("gmail").then(
        (r) => r.id || "",
        () => "",
      )
    : Promise.resolve(""));

/** Google's client ID, or "" while the site owner has not set Gmail up. */
export function useGmail() {
  const [id, set] = useState("");
  useEffect(() => {
    let live = true;
    clientId().then((v) => live && set(v));
    return () => {
      live = false;
    };
  }, []);
  return id;
}

const url64 = (b: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
const random = () => url64(crypto.getRandomValues(new Uint8Array(32)));

/** Opens Google's own sign-in window. index.html passes its answer back here. */
async function connect(id: string, cancel: AbortSignal): Promise<Access> {
  const popup = open("", "briefready-gmail", "width=520,height=680");
  if (!popup)
    throw Error("Allow pop-ups for this site, then connect Gmail again.");
  const state = "gmail." + random(),
    verifier = random();
  const line = new BroadcastChannel("briefready.gmail");
  try {
    const challenge = url64(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)),
    );
    const answer = new Promise<{ code?: string }>((ok, no) => {
      line.onmessage = (e) => {
        // Only an answer to this exact request counts.
        if (e.data?.state === state) ok(e.data);
      };
      cancel.addEventListener("abort", () => no(Error("")));
    });
    popup.location.href =
      "https://accounts.google.com/o/oauth2/v2/auth?" +
      new URLSearchParams({
        client_id: id,
        redirect_uri: location.origin + "/",
        response_type: "code",
        scope,
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        prompt: "select_account",
      });
    const { code } = await answer;
    if (!code) throw Error("Gmail was not connected.");
    const r = await api<{ token: string; seconds: number; scope: string }>(
      "gmail-connect",
      { code, verifier },
    );
    if (!r.scope.split(" ").includes(scope))
      throw Error(
        "Google did not get your permission to read email. Connect again and tick the Gmail box.",
      );
    return { token: r.token, until: Date.now() + (r.seconds - 60) * 1000 };
  } finally {
    line.close();
  }
}
/** The browser asks Gmail directly, so emails never reach BriefReady's server. */
async function gmail<T>(path: string): Promise<T> {
  if (!access || access.until < Date.now()) {
    access = null;
    throw Error("Gmail access has ended. Connect again.");
  }
  const r = await fetch(
    "https://gmail.googleapis.com/gmail/v1/users/me/messages" + path,
    { headers: { Authorization: "Bearer " + access.token } },
  );
  if (r.status === 401) {
    access = null;
    throw Error("Gmail access has ended. Connect again.");
  }
  if (!r.ok) throw Error("Gmail did not answer. Try again in a moment.");
  return r.json();
}
async function find(words: string) {
  const { messages = [] } = await gmail<{ messages?: { id: string }[] }>(
    "?" + new URLSearchParams({ maxResults: "10", q: words || "in:inbox" }),
  );
  return Promise.all(
    messages.map((m) =>
      gmail<Message>(
        `/${m.id}?format=metadata&metadataHeaders=From&metadataHeaders=Subject&metadataHeaders=Date`,
      ),
    ),
  );
}
const sender = (from: string) =>
  from.replace(/\s*<[^>]*>\s*$/, "").replace(/^"|"$/g, "") || from;
const day = (date: string) => {
  const d = new Date(date);
  return isNaN(+d)
    ? ""
    : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

/** Connect Gmail, find the client's email and use its words. */
export function Gmail({
  id,
  onText,
  start,
}: {
  id: string;
  onText: (v: string) => void;
  /** Show the sign-in or the inbox straight away. */
  start?: boolean;
}) {
  const [shown, show] = useState(!!start),
    [on, set] = useState(!!access),
    [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [words, search] = useState(""),
    [list, fill] = useState<Message[] | null>(null);
  const stop = useRef<AbortController | null>(null);
  useEffect(() => () => stop.current?.abort(), []);
  async function run(label: string, job: () => Promise<void>) {
    wait(label);
    fail("");
    try {
      await job();
    } catch (e) {
      fail(e instanceof Error ? e.message : "Something went wrong.");
    }
    set(!!access);
    wait("");
  }
  const load = (q = "") =>
    run("Looking…", async () => {
      fill(await find(q));
    });
  useEffect(() => {
    if (shown && access && !list) load();
  }, [shown]);
  if (!id) return null;
  if (!shown)
    return (
      <button type="button" className="btn mb-4" onClick={() => show(true)}>
        <Mail /> Import from Gmail
      </button>
    );
  return (
    <section className="gmail" aria-label="Gmail" aria-busy={!!busy}>
      {!on ? (
        <>
          <p>
            Read only. BriefReady keeps only the email you choose, and forgets
            the connection when you close this page.
          </p>
          <div className="flex gap-2 flex-wrap">
            <button
              type="button"
              className="btn blue"
              disabled={!!busy}
              onClick={() => {
                const c = (stop.current = new AbortController());
                run("Waiting for Google…", async () => {
                  access = await connect(id, c.signal);
                  set(true);
                  fill(await find(""));
                });
              }}
            >
              <Mail /> {busy || "Connect Gmail"}
            </button>
            {busy && (
              <button
                type="button"
                className="btn"
                onClick={() => stop.current?.abort()}
              >
                Cancel
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              load(words.trim());
            }}
          >
            <input
              aria-label="Search Gmail"
              placeholder="Client’s name or a word"
              value={words}
              onChange={(e) => search(e.target.value)}
            />
            <button className="btn" disabled={!!busy}>
              <Search /> Search
            </button>
          </form>
          <ul>
            {list?.map((m) => (
              <li key={m.id}>
                <button
                  type="button"
                  disabled={!!busy}
                  onClick={() =>
                    run("Opening…", async () => {
                      const full = await gmail<Message>(`/${m.id}?format=full`);
                      const text = bodyOf(full.payload);
                      if (!text) throw Error("This email has no text to read.");
                      onText(text);
                      show(false);
                    })
                  }
                >
                  <b>{sender(header(m.payload, "from"))}</b>
                  <time>{day(header(m.payload, "date"))}</time>
                  <span>{header(m.payload, "subject") || "No subject"}</span>
                  <small>{plain(m.snippet)}</small>
                </button>
              </li>
            ))}
          </ul>
          {list && !list.length && !busy && <p>No emails found.</p>}
          <button
            type="button"
            className="link"
            onClick={() => {
              const token = access?.token;
              access = null;
              fill(null);
              set(false);
              if (token) api("gmail-disconnect", { token }).catch(() => {});
            }}
          >
            Disconnect Gmail
          </button>
        </>
      )}
      <p role="status">{error || (on && busy) || ""}</p>
    </section>
  );
}
