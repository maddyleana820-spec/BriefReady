import { useState } from "react";
import { Copy, Play, Sparkles } from "lucide-react";
import { hosted } from "./Account";
import type { Project } from "./projects";

export const AskButton = ({ open }: { open: (v: string) => void }) => (
  <button
    className="btn"
    aria-label="Ask Briefly"
    title="Ask Briefly"
    onClick={() => open("Ask Briefly")}
  >
    <Sparkles />
    Ask Briefly
  </button>
);
const tests = [
  ["analyze_request", "Find what is missing"],
  ["write_brief", "Write the brief"],
] as const;

/** The website's own MCP address, with a live call to prove it works. */
export function Connect({ p, say }: { p: Project; say: (v: string) => void }) {
  const address = location.origin + "/mcp";
  const [result, show] = useState(""),
    [busy, wait] = useState(""),
    [error, fail] = useState("");
  const messages = p.review.messages.filter((m) => m.trim());
  if (!hosted)
    return (
      <p>
        This copy runs on your computer, so it has no web address for AI apps.
        Open the BriefReady website to connect one.
      </p>
    );
  async function run(name: string) {
    wait(name);
    fail("");
    try {
      const response = await fetch("/mcp", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json, text/event-stream",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name,
            arguments: {
              messages: messages.length
                ? messages
                : ["Need a website for my bakery. Budget 25k."],
              project_type: p.preset,
            },
          },
        }),
      });
      const body = await response.json();
      const text = body.result?.content?.[0]?.text;
      if (!text || body.result.isError)
        throw Error(text || body.error?.message || "Try again.");
      show(text);
    } catch (e) {
      fail(
        "The call did not work. " +
          (e instanceof Error ? e.message : "Check your connection."),
      );
    } finally {
      wait("");
    }
  }
  return (
    <div className="connect">
      <p>
        Claude and other AI apps can use BriefReady through this address (MCP).
        It needs no account and nothing installed.
      </p>
      <label className="tool-field">
        MCP address
        <span className="address">
          <input readOnly value={address} onFocus={(e) => e.target.select()} />
          <button
            type="button"
            className="btn blue"
            onClick={() =>
              navigator.clipboard.writeText(address).then(
                () => say("Address copied"),
                () => fail("Copy was blocked. Select the address and copy it."),
              )
            }
          >
            <Copy /> Copy
          </button>
        </span>
      </label>
      <div>
        <strong>Add it to Claude</strong>
        <ol>
          <li>Open Settings, then Connectors.</li>
          <li>Choose Add custom connector and paste the address.</li>
          <li>
            Ask: “Use BriefReady to check this client message”, and paste it.
          </li>
        </ol>
      </div>
      <div>
        <strong>Try it here</strong>
        <p>
          This sends{" "}
          {messages.length ? "the open project’s messages" : "a short example"}{" "}
          to the address above and shows the real reply. BriefReady does not
          store them.
        </p>
        <div className="try mt-2">
          {tests.map(([name, text]) => (
            <button
              key={name}
              type="button"
              className="btn"
              disabled={!!busy}
              onClick={() => run(name)}
            >
              <Play /> {busy === name ? "Running…" : text}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      {result && <pre aria-label="Reply from BriefReady">{result}</pre>}
    </div>
  );
}
