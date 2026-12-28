# Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React app"] --> Rules["Rules: src/analyze.ts"]
    UI --> Scene["3D stack: three.js"]
    UI --> Local[("Browser storage, guest mode")]
    Client["Client page, no account"]
  end
  subgraph Vercel
    API["/api: cloud/app.ts"]
    MCP["/mcp: mcp/"]
  end
  UI -->|"encrypted projects"| API
  Client -->|"private link"| API
  API --> DB[("Postgres")]
  API -.->|"optional, needs a key"| Model["Gemini or Claude AI"]
  Apps["Claude and other AI apps"] --> MCP
  MCP --> Rules2["The same rules"]
```

- **One set of rules.** `src/analyze.ts`, `src/projects.ts` and `src/quote.ts` have no browser code, so the app, the server, the MCP tools and the tests all share them.
- **Guest mode** keeps the project library in the browser. It is not encrypted there.
- **Accounts.** Projects are encrypted with a key derived from the password. There is no password reset.
- **Client links.** The token sits after `#`, so it is not sent in page requests. While a client types, the freelancer sees only which questions are filled in. The words arrive when the client sends them.
- **Receipts.** The server signs the fingerprint of the approved text, the typed name and the time with Ed25519.
- **Demo.** `demo-create` makes a real client link that lasts two hours. Its text is fixed on the server, so nobody can publish their own brief through it. It is limited per visitor and per day.
- **Optional AI.** Any quote the client did not write word for word is dropped.

| Folder | What is in it |
|---|---|
| `Source/src` | App, rules, client page, demo, 3D |
| `Source/cloud`, `Source/api` | Hosted backend and its tests |
| `Source/mcp` | Tools for AI apps |
| `Source/benchmark` | Labelled messages |
