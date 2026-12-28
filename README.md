# BriefReady

BriefReady turns a freelancer's messy client messages into a brief the client signs. It shows what is confirmed, what is unclear and what to ask, always with the client's exact words. The client then answers and approves the scope and price on a private link.

- **Live site:** https://briefready-vercel-ten.vercel.app
- **Try both sides without signing in:** https://briefready-vercel-ten.vercel.app/#demo

![BriefReady home page](docs/home.png)

[Features](docs/FEATURES.md) · [Architecture](docs/ARCHITECTURE.md) · [Testing](docs/TESTING.md) · [Roadmap](docs/ROADMAP.md)

## Run it from source

You need Node.js 24.

```sh
cd Source
npm ci
npm test
npm run build
npx vite build && node cloud/dev.mjs
```

The last line starts the full site at http://127.0.0.1:4555 with a temporary database, so no settings are needed. To host it yourself, see `Source/.env.example`.

## What's here

- `index.html`: the complete offline build (guest mode). Open it in Chrome or Edge, or use the live demo above.
- `server.cjs` and `Start BriefReady.cmd`: an optional local account server with 2FA (Node.js 24+). See `ACCOUNTS.md`. It is for local use only and must not be exposed to a network.
- `mcp.cjs`: BriefReady as tools for Claude and other AI apps (MCP). See below.
- `Source/`: the editable React + TypeScript project (Vite, Tailwind, pdf-lib). See `Source/README.md` for the judge walkthrough, what changed for the finals, and known limits.
- `Source/cloud` and `Source/api`: the hosted backend for accounts, sync, client links and signed approvals.

## Use it from Claude (MCP)

**On the website:** the hosted site serves MCP at `/mcp`. In Claude, open Settings → Connectors → Add custom connector and paste the site address followed by `/mcp`. It needs no account, stores no messages and works with any MCP app that supports remote servers.

**On your computer:** `mcp.cjs` has the same tools. It needs Node.js 20+ and nothing to install, makes no network calls and cannot change anything.

| Tool | What it does |
|---|---|
| `analyze_request` | Confirmed, unclear and not-found points with the client's exact words, plus questions to ask |
| `write_brief` | Brief, checklist and client questions |
| `check_scope_change` | Possible added work and contradictions in a new reply |
| `read_whatsapp_chat` | One person's messages from an exported WhatsApp chat |

- **Claude Code:** open this folder and approve the `briefready` server from `.mcp.json`.
- **Claude Desktop:** in Settings → Developer → Edit Config, add the block below with your own full path, then restart the app.

```json
{
  "mcpServers": {
    "briefready": {
      "command": "node",
      "args": ["C:\\full\\path\\to\\BriefReady\\mcp.cjs"]
    }
  }
}
```

Then try: "Use BriefReady to check this client message: …"

The tools themselves use rules, not AI, and so does the review on the website. The AI (Gemini or Claude) in the website's Ask Briefly chat is separate. It works only when the site owner adds a key, and visitors can untick it. The AI app that calls them does see the messages you paste into it.

## Licence and credits

MIT, see `LICENSE`. Other notices are in `THIRD-PARTY.txt`. The layout follows Lumora, a free template from GetLayers. OpenAI Codex and Claude Code wrote much of the code, tests and documentation; `Source/README.md` says which parts.

Built by Tech Solverzz for CodeWarriors India 2026 (Full-Stack Product Engineering track).
