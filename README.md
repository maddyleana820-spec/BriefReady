# BriefReady

BriefReady helps freelancers turn informal client requests into an editable brief, checklist and prioritized follow-up questions. It runs in the browser.

**Live demo:** https://briefready-vercel-ten.vercel.app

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
| `analyze_request` | Confirmed, unclear and missing points with the client's exact words, plus questions to ask |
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

The tools themselves use rules, not AI, and so does the review on the website. The optional Claude AI in the website's Ask chat is separate and off by default. The AI app that calls them does see the messages you paste into it.

Built for CodeWarriors India 2026 (Full-Stack Product Engineering track).
