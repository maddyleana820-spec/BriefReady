import { useEffect, useRef, useState } from "react";
import { Mic, Square } from "lucide-react";
export const canSpeak = () => !!Engine;
const Engine: any =
  typeof window === "undefined"
    ? undefined
    : (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
export const languages = [
  ["en-IN", "English"],
  ["hi-IN", "हिन्दी"],
] as const;
const problems: Record<string, string> = {
  "not-allowed": "Allow the microphone for this site, then try again.",
  "service-not-allowed": "This browser does not allow voice typing here.",
  "audio-capture": "No microphone was found.",
  network: "Voice typing needs an internet connection in this browser.",
  "language-not-supported": "This browser cannot type in that language.",
};

/** Speak instead of typing, with the browser's own speech recognition. */
export function Voice({
  value,
  onText,
  compact,
  tongue,
}: {
  value: string;
  onText: (v: string) => void;
  compact?: boolean;
  /** Set when the page has one language choice for every question. */
  tongue?: string;
}) {
  const [on, set] = useState(false),
    [heard, hear] = useState(""),
    [error, fail] = useState(""),
    [language, choose] = useState<string>(languages[0][0]);
  const engine = useRef<any>(null),
    wanted = useRef(false),
    latest = useRef({ value, onText });
  latest.current = { value, onText };
  function stop() {
    wanted.current = false;
    engine.current?.stop();
    set(false);
  }
  useEffect(
    () => () => {
      wanted.current = false;
      engine.current?.abort();
    },
    [],
  );
  function listen() {
    const r = new Engine();
    engine.current = r;
    r.lang = tongue || language;
    r.interimResults = true;
    r.onresult = (e: any) => {
      let soft = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const said = e.results[i][0].transcript.trim();
        if (!e.results[i].isFinal) soft += said + " ";
        else if (said) {
          const before = latest.current.value.trimEnd();
          const next =
            (before ? before + (/[.!?।,]$/.test(before) ? " " : ". ") : "") +
            said[0].toUpperCase() +
            said.slice(1);
          // Two sentences can arrive before the page redraws.
          latest.current.value = next;
          latest.current.onText(next);
        }
      }
      hear(soft.trim());
    };
    r.onerror = (e: any) => {
      if (["no-speech", "aborted"].includes(e.error)) return;
      wanted.current = false;
      fail(problems[e.error] || "Voice typing stopped. Try again.");
    };
    // Phones end after each sentence, so keep going until Stop is pressed.
    r.onend = () => {
      hear("");
      if (wanted.current) {
        try {
          r.start();
          return;
        } catch {}
      }
      wanted.current = false;
      set(false);
    };
    try {
      r.start();
      wanted.current = true;
      set(true);
      fail("");
    } catch {
      fail("Voice typing did not start. Try again.");
    }
  }
  if (!Engine)
    return compact ? null : (
      <p className="voice-note">
        To speak instead of typing, open this page in Chrome, Edge or Safari.
      </p>
    );
  return (
    <div className={"voice" + (compact ? " compact" : "")}>
      <button
        type="button"
        className="btn"
        aria-pressed={on}
        aria-label={on ? "Stop listening" : "Speak instead of typing"}
        onClick={on ? stop : listen}
      >
        {on ? <Square /> : <Mic />}
        {!compact && (on ? "Stop" : "Speak")}
      </button>
      {!tongue && (
        <select
          aria-label="Spoken language"
          value={language}
          disabled={on}
          onChange={(e) => choose(e.target.value)}
        >
          {languages.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      )}
      <span role="status">
        {on
          ? heard || "Listening…"
          : error ||
            (compact
              ? ""
              : "Your browser turns speech into text and may use its own online service.")}
      </span>
    </div>
  );
}
