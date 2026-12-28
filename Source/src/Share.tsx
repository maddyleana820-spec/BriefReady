import { terms, type Maker } from "./maker";
import { useEffect, useMemo, useRef, useState } from "react";
import { ImageUp, Mail, MessageCircle, Upload, Save } from "lucide-react";
import { api, hosted } from "./Account";
import type { Book } from "./projects";
import {
  backup,
  from,
  merge,
  parseChat,
  readBackup,
  senders,
  type ChatMessage,
} from "./transfer";
// Very long links are cut off by browsers and mail apps.
const longest = 6000;
export function Share({
  text,
  subject,
  say,
}: {
  text: string;
  subject: string;
  say: (v: string) => void;
}) {
  function open(base: string) {
    const url = base + encodeURIComponent(text);
    if (url.length > longest) {
      void navigator.clipboard.writeText(text).then(
        () => say("Too long for a link. Copied, so paste it in the message."),
        () => say("Too long for a link. Use Copy instead."),
      );
      window.open(base, "_blank", "noopener");
    } else window.open(url, "_blank", "noopener");
  }
  return (
    <>
      <button
        className="btn"
        disabled={!text}
        onClick={() => open("https://wa.me/?text=")}
      >
        <MessageCircle />
        WhatsApp
      </button>
      <button
        className="btn"
        disabled={!text}
        onClick={() =>
          open(
            "https://mail.google.com/mail/?view=cm&fs=1&su=" +
              encodeURIComponent(subject) +
              "&body=",
          )
        }
      >
        <Mail />
        Gmail
      </button>
    </>
  );
}
/** Shrinks a picture so it uploads fast and stays readable. */
async function shrink(file: File) {
  const picture = await createImageBitmap(file);
  const scale = Math.min(1, 1800 / Math.max(picture.width, picture.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85).split(",")[1];
}
/** Fills the message box from a chat file, a pasted chat or a screenshot. */
export function ChatImport({
  text,
  onText,
  kept,
  keep,
}: {
  text: string;
  onText: (v: string) => void;
  /** The exact text the user chose to keep whole. */
  kept: string;
  keep: (v: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null),
    photo = useRef<HTMLInputElement>(null);
  const [chat, set] = useState<ChatMessage[]>([]),
    [who, pick] = useState(""),
    [by, allow] = useState<Maker>(),
    [busy, wait] = useState(false),
    [note, tell] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    if (hosted)
      api<{ on: boolean; by?: Maker }>("ai").then(
        (r) => allow(r.on ? r.by || "Claude" : undefined),
        () => {},
      );
  }, []);
  function choose(list: ChatMessage[], name: string) {
    set(list);
    pick(name);
    onText(from(list, name));
  }
  const pasted = useMemo(() => parseChat(text), [text]);
  const asking = pasted.length > 0 && kept !== text;
  return (
    <div className="mb-4">
      <input
        ref={input}
        hidden
        type="file"
        accept=".txt,text/plain"
        aria-label="WhatsApp chat file"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          fail("");
          set([]);
          if (file.size > 5e6) return fail("Choose a chat file under 5 MB.");
          const list = parseChat(await file.text());
          if (!list.length)
            return fail(
              "No messages found. In WhatsApp choose Export chat, Without media, then pick the .txt file.",
            );
          choose(list, senders(list)[0]);
        }}
      />
      <input
        ref={photo}
        hidden
        type="file"
        accept="image/*"
        aria-label="Chat screenshot"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          fail("");
          tell("");
          set([]);
          wait(true);
          try {
            const r = await api<{
              messages?: { side: string; text: string }[];
            }>("read-image", { image: await shrink(file) });
            if (!r.messages) throw Error(by + " could not read it just now.");
            if (!r.messages.length)
              throw Error("No readable messages in that picture.");
            const list = r.messages.map((m) => ({
              from: m.side === "right" ? "Right side (you)" : "Left side",
              text: m.text,
            }));
            const left = list.some((m) => m.from === "Left side");
            choose(list, left ? "Left side" : list[0].from);
            tell(`Read by ${by} AI. Check it against the screenshot.`);
          } catch (x) {
            fail(
              (x instanceof Error && x.message) ||
                "This picture could not be opened.",
            );
          } finally {
            wait(false);
          }
        }}
      />
      <div className="flex gap-2 flex-wrap">
        <button
          type="button"
          className="btn"
          onClick={() => input.current?.click()}
        >
          <Upload />
          Import WhatsApp chat
        </button>
        {by && (
          <button
            type="button"
            className="btn"
            disabled={busy}
            title={`Sends the picture to ${by} AI to read the text`}
            onClick={() => photo.current?.click()}
          >
            <ImageUp />
            {busy ? "Reading…" : `Read a screenshot with ${by} AI`}
          </button>
        )}
      </div>
      {by && <p className="hint">A screenshot is sent {terms[by]}</p>}
      {asking ? (
        <fieldset className="who">
          <legend>
            {senders(pasted).length > 1
              ? "This is a chat. Which one is the client?"
              : "Remove the names and times?"}
          </legend>
          <div className="chips">
            {senders(pasted)
              .slice(0, 8)
              .map((n) => (
                <button type="button" key={n} onClick={() => choose(pasted, n)}>
                  {n}
                </button>
              ))}
            <button type="button" onClick={() => keep(text)}>
              Keep everything
            </button>
          </div>
        </fieldset>
      ) : (
        chat.length > 0 && (
          <label className="tool-field mt-4">
            Who is the client?
            <select value={who} onChange={(e) => choose(chat, e.target.value)}>
              {senders(chat).map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
        )
      )}
      {note && <p role="status">{note}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
export function Backup({
  book,
  change,
  say,
}: {
  book: Book;
  change: (b: Book) => void;
  say: (v: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, fail] = useState("");
  return (
    <section className="mt-4">
      <h3>Backup</h3>
      <p>Save all projects to a file, or add projects from a backup.</p>
      <div className="flex gap-2 flex-wrap mt-3">
        <button
          type="button"
          className="btn"
          disabled={!book.projects.length}
          onClick={() => {
            const a = document.createElement("a");
            a.href = URL.createObjectURL(
              new Blob([backup(book)], { type: "application/json" }),
            );
            a.download =
              "BriefReady-backup-" +
              new Date().toLocaleDateString("en-CA") +
              ".json";
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 2000);
          }}
        >
          <Save />
          Download backup
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => input.current?.click()}
        >
          <Upload />
          Restore backup
        </button>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept=".json,application/json"
        aria-label="Backup file"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          fail("");
          try {
            const next = readBackup(await file.text());
            change(merge(book, next));
            say("Backup restored");
          } catch (x) {
            fail(x instanceof Error ? x.message : "Restore failed.");
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
