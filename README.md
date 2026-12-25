# BriefReady

BriefReady helps freelancers turn informal client requests into an editable brief, checklist and prioritized follow-up questions. It runs in the browser.

**Live demo:** https://briefready-vercel-ten.vercel.app

## What's here

- `index.html`: the complete offline build (guest mode). Open it in Chrome or Edge, or use the live demo above.
- `server.cjs` and `Start BriefReady.cmd`: an optional local account server with 2FA (Node.js 24+). See `ACCOUNTS.md`. It is for local use only and must not be exposed to a network.
- `Source/`: the editable React + TypeScript project (Vite, Tailwind, pdf-lib). See `Source/README.md` for the judge walkthrough, what changed for the finals, and known limits.
- `Source/cloud` and `Source/api`: the hosted backend for accounts, sync, client links and signed approvals.

Built for CodeWarriors India 2026 (Full-Stack Product Engineering track).
