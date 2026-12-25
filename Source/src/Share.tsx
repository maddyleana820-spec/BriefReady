import { useRef, useState } from "react";
import { Mail, MessageCircle, Upload, Save } from "lucide-react";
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
export function ChatImport({ onText }: { onText: (v: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [chat, set] = useState<ChatMessage[]>([]),
    [who, pick] = useState(""),
    [error, fail] = useState("");
  function choose(list: ChatMessage[], name: string) {
    pick(name);
    onText(from(list, name));
  }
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
          set(list);
          choose(list, senders(list)[0]);
        }}
      />
      <button
        type="button"
        className="btn"
        onClick={() => input.current?.click()}
      >
        <Upload />
        Import WhatsApp chat
      </button>
      {chat.length > 0 && (
        <label className="tool-field mt-4">
          Who is the client?
          <select value={who} onChange={(e) => choose(chat, e.target.value)}>
            {senders(chat).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
      )}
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
