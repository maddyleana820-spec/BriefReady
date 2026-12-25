# BriefReady | Tech Solverzz · Finals

BriefReady helps freelancers turn informal client requests into an editable brief, checklist and prioritized follow-up. Guest mode runs entirely in the browser. The hosted version adds accounts, sync and client links.

## What changed for the finals

- **Faster loading.** The page went from 6.3 MB to 1.5 MB with the 3D scene included, about 0.5 MB compressed.
- **Better reading of real messages.** It understands 50k, 2 lakh, ranges, “members can book classes”, features of an old site, and common Hinglish and basic Hindi phrases.
- **Hosted accounts.** Password plus authenticator app, one-time recovery codes, and projects encrypted with a key derived from the password.
- **Sync.** Signed-in devices check for changes about every six seconds. If two devices save at once, the changes are merged. Within a single project, the newer edit wins.
- **Client link.** A client opens a private page without an account, answers the open questions and approves the exact wording.
- **Signed approval receipt.** The server signs the brief’s fingerprint, the typed name and the time (Ed25519). Verify receipt shows if the wording has changed.
- **WhatsApp and Gmail.** Import an exported WhatsApp chat, and open a filled-in WhatsApp or Gmail message.
- **New look.** Rebuilt on the free Lumora template from GetLayers, with a full-screen menu and a hero that uncovers the client's own words.
- **3D home page.** The site opens on a shelf with one stack per project. Drag, use the arrows or select a stack to bring it forward, then open it. Below are the totals and a searchable list, which also work without WebGL. An almost empty shelf is filled with samples that are saved only if opened (src/Home.tsx, src/shelf.ts).
- **3D project stack.** Every finding is a file in a real 3D scene (three.js): solid when confirmed, crooked when unclear, an outline when missing. Drag to turn it, select a file to open that finding, and change tabs to rearrange it. It draws only while something moves, follows the reduced-motion setting, and falls back to the drawn folder without WebGL.
- **MCP on the website.** The hosted site has its own MCP address at /mcp with four read-only tools. It needs no account, database or local program. Connect AI in the top bar shows the address and makes a live call. The same tools also run locally from mcp.cjs. See mcp/ and the repository README.
- **Quotes.** Price the confirmed work, add GST and split it into payments. The client approves the brief and the prices together, so the signed receipt covers both. An optional UPI code opens the client's own UPI app. BriefReady never handles money and does not know if a payment was made (src/quote.ts, src/QuoteTool.tsx).
- **Paid changes.** Work added after approval gets its own price and extra days. The client approves or declines it on the same private page, with its own signed receipt.
- **Live client room.** The client's page shows the same 3D stack. A file turns solid when they answer its question, and the freelancer's stack follows within a few seconds. Unsent words are not shared, only which questions are filled in (src/room.ts).
- **3D timeline.** History has a slider that replays the project from the first message to now.
- **Ask.** A chat answers questions about the open project from the built-in rules and lists phrases no finding covers, such as “diet plan section”, so they can be added. Claude AI can be switched on by the site owner, and each user then has to turn it on. AI quotes are dropped unless the client wrote those exact words (src/helper.ts, cloud/ai.ts).
- **Voice.** Speak a request or an answer in English or Hindi with the browser's speech recognition. The browser may use its own online service. Recorded WhatsApp voice files are not supported.
- **Backup.** Download and restore the whole project library.

## Run the demo

Open index.html in the repository root in Edge or Chrome. This is a complete, offline copy of the production build. Use New review to paste one English or Hinglish request (up to 15,000 characters). Clear data after using shared devices.

## 90-second judge walkthrough

1. Open the bakery example. Select “clean” and explain why style is uncertain. Select the contact form finding to locate its exact source. Choose Missing to show the unresolved menu behavior and form destination.
2. Show “To be confirmed” under Timeline in Draft brief. Choose Add client reply and paste this fictional answer.

> The menu is view-only. Send form submissions to hello@example.com. Launch by January 12, 2027. Budget is $2500. We will provide copy.

3. Compare the new open count and updated draft. Look for the deadline and form destination. The design reference still needs a client answer. Show the undo option.
4. Change an editable line. Check a task. Open Questions and choose Polite email, then Copy. Use Export all and select Markdown to view the bundle before downloading.
5. Load Quick request. A request for a modern website should never acquire an invented page count.

## Five-feature demo

Choose Load sample → Scope change demo to open a fictional bakery request and reply. Compare the two readiness scores, then use Download comparison PDF for a version-specific report. The report can include previous wording and omitted questions, so review it before sharing. In Risks, inspect the source messages and use Add scope question to create a P1 pricing question. Open the readiness ring to review remaining decisions by priority. Projects can sort by name, readiness or recent activity. Export PDF downloads the current client brief separately.

## Project tools

Choose New review to create a separate project. Pick General, Website, Mobile app, Branding, E-commerce or Video. The project type adds specific questions to the audit. Switch presets from the readiness ring. This rebuilds the draft and saves a version.

- Projects searches names, request text and replies. Filter by approval status or delete an individual project. Clear data removes the entire current library and its versions.
- Readiness is the percentage of active findings marked Confirmed, with equal weight and rounding to the nearest percent. It measures the evidence in the request, not delivery progress or a guarantee of completeness.
- Risks shows possible conflicting dates, budgets, page counts and contested features, plus missing decisions and their possible impact. Check new scope against the last approved snapshot, or the first saved version if no approval exists. Added work is a review prompt. The client may already have agreed to it.
- Compare shows the changes in confirmed evidence, open decisions, editable fields, checklist and selected questions. Use the dropdown to compare with an earlier version.
- History creates manual checkpoints and keeps snapshots before reanalysis. Restoring makes a new draft. Inline edits are autosaved, so save a checkpoint before a series of edits you might want to undo.
- Approval records confirmation already received from the client. A client link gives a server-signed receipt. You can also type in a confirmation yourself, which is a manual record without a signature. Neither verifies legal identity. Editing an approved version archives that approval and starts a draft.
- Export PDF downloads the current brief, checklist and selected questions. The approval name, date and channel appear when approved. The internal note stays private. Review the PDF before sharing. Unsupported font lines use local browser rendering.

Try replying to the bakery sample with “The menu is view-only. Add checkout and a chatbot. Budget is $800. Launch May 8.” Then add “Budget is $950. Launch May 10.” Inspect Risks, Compare and History. These are fictional demo inputs.

The app migrates existing drafts to a project library. Browser storage and the local server have finite capacity. Watch the save indicator before leaving. A PDF is a readable export and cannot restore the full project history.

Codex generated these additions using React, TypeScript and pdf-lib. Run node tools-browser.cjs after building with Playwright and Edge available for a demonstration with test data. The script creates example.pdf and screenshots in the working directory.

## Source and deployment

Use Node.js 24 with npm. From the repository root run the following commands.

```sh
npm ci
npm test
npm run build
npm start
```

The production artifact is dist/index.html. It contains the scripts, styles, icons, notices and font. Open http://127.0.0.1:43871/ for local accounts. See ACCOUNTS.md. For the hosted version, deploy this Source folder to Vercel with vercel.json, a Postgres DATABASE_URL and BRIEFREADY_KEY (64 random hex characters, kept secret and never changed). To try the hosted version locally with a temporary in-memory database, run npx vite build and then node cloud/dev.mjs. For guest-only static hosting, publish only the HTML file. Never publish the data folder. To reproduce the browser tests with Microsoft Edge installed, run npm install --no-save --package-lock=false playwright followed by node browser.cjs after building. The script writes desktop and mobile screenshots in the working directory.

## Architecture and plan alignment

- React 18 and TypeScript handle state, editable fields, dialogs, filtering and quote navigation in src/main.tsx. Tailwind 3, custom CSS and Lucide React implement the responsive workspace. Onest is bundled locally via Fontsource. The 3D file stack is in src/scene.ts and src/Stage.tsx. src/Desk.tsx holds the CSS folder used when WebGL is not available. The Reduce motion preference under How it works, or a device preference for reduced motion, disables the animations and cursor trail.
- src/analyze.ts is rule-based text analysis, not a trained language model. It uses deterministic English, Hinglish and basic Hindi patterns, clause context, conflict checks and gap rules. It binds each nonmissing finding to an exact substring. Its vocabulary and examples draw on the Round 1 plan, event brief and synthetic fixtures.
- src/model.ts builds drafts from confirmed phrases, ranks and selects questions, and serializes text and Markdown. Replies append evidence and rebuild the model. One prior snapshot in memory supports undo until another analysis or reload.
- All three planned improvements are available. Bidirectional navigation connects quotes to findings. Reply review updates recognized decisions. Chat, email and Markdown exports use the same edited state.
- Vite and vite-plugin-singlefile produce the standalone file. TypeScript checks the build. Vitest and Playwright cover the model and browser behavior. See package-lock.json for dependencies and THIRD-PARTY.txt for distribution notices.
- cloud/app.ts is the hosted backend: accounts, sync, client links and receipts. api/[route].ts connects it to Vercel and Postgres. cloud/app.test.ts runs it against an in-process Postgres.
- The review uses no AI model, analytics or downloaded training data. The optional Claude AI in Ask is off unless the server has ANTHROPIC_API_KEY, or BRIEFREADY_AI=gateway on Vercel (Vercel AI Gateway, which needs credit on the team). Each request goes through this site's own function with a per-visitor and a daily limit. If AI fails, Ask answers from the rules and says so. In guest mode the project library is not sent to a backend; on the hosted site, opening Ask checks whether AI is available, and messages are sent only after the user turns AI on. In guest mode, browser localStorage holds the project library unencrypted where supported. Clipboard and Blob downloads are explicit user actions. Clear data does not erase downloaded files or clipboard contents.

## Validation and limits

All 71 Vitest cases passed in the finals development run. A second Edge run covered quotes, paid changes, the live room, the timeline, Ask and voice with a simulated microphone and a stand-in AI. Real Claude replies, a real microphone and real UPI payments were not part of that run. An Edge run with two signed-in browsers and a phone-sized client checked sign-up with 2FA, sync, client answers, a turned-off link, approval, receipt verification and PDF export against a local copy of the backend.

The benchmark in benchmark/ has 34 labelled messages (24 English, 10 Hinglish or Hindi). The rules find 89 of 91 English facts and 36 of 38 Hinglish or Hindi facts. The Round 2 rules found 60 and 22. **These messages were written for this project with AI help and the rules were tuned while using them, so this is a regression check, not a measure of real-world accuracy.** Run node benchmark/run.ts to repeat it.

Earlier Round 2 checks follow. An automated Edge run checked navigation, reply updates, undo, restoring saved edits, checklist toggles, clipboard API success feedback, downloaded Markdown contents, clearing and new input. All four tabs passed page width checks at 360, 768, 900 and 1280 CSS pixels. Clipboard feedback checks API success without reading the system clipboard. The phone layout was checked in emulation. These are software tests. No human testing results are claimed.

Known limits: other languages are not supported. There is no live co-editing; sync takes a few seconds and one account is used per workspace. Approval receipts prove the wording and time, not who typed the name. WhatsApp and Gmail open a message for you to send; BriefReady does not read or send messages itself. There is no password reset. Guest projects still live in one browser, so use an account or a backup.

The rules can miss unfamiliar phrasing, confuse distinct milestones and fail to interpret complex negation. Dates are matched as text. Quote matching verifies the wording, not the interpretation. Verify the draft manually. Changes to a quote status rebuild the output but do not recompute every related gap. Reply analysis can replace edits. Future work includes field-level merges and evaluating more real requests with consent.

## Before submitting

Verify the organizer's build window and AI rules. Publish eligible source and truthful history to a judge-accessible repository or obtain approval for an alternative. Test access from a signed-out session. No hosting or repository publication is included here.

**AI disclosure draft** — OpenAI Codex adapted the previous AI-assisted vanilla JavaScript prototype and generated the React interface, local analysis rules, export logic, test scripts and documentation using the event problem statement and the Tech Solverzz Round 1 plan. Codex ran automated tests and revised conflict handling. Claude Code (Anthropic) wrote the finals changes listed at the top, including the rules, hosted backend, client page, tests and benchmark messages. Add any other assistance and describe your own subsequent work accurately.

### Contribution log to complete

These are planned roles from Round 1. Record only work each member actually carried out and attach evidence.

| Member                | Planned area         | Actual contribution and evidence |
| --------------------- | -------------------- | -------------------------------- |
| S Leana Gowri Shankar | Lead and UI          | Pending                          |
| V. Kumaragurubaran    | Extraction           | Pending                          |
| Naga Dharshini        | Design               | Pending                          |
| Levin E               | State and export     | Pending                          |
| Nethra P              | Research             | Pending                          |
| C Kishothadaman       | Documentation and QA | Pending                          |

### Usability test sheet

Ask 3–5 consenting freelancers or student teams to use fictional messages. Ask each to identify an unsupported assumption, find the original quote, add a deadline and copy a client message without coaching. Time the task and ask which status they found least clear. Capture one row per session.

| Anonymous ID / date | Time | Tasks completed | Misclassification or friction | Feedback with consent | Change and retest |
| ------------------- | ---- | --------------- | ----------------------------- | --------------------- | ----------------- |
|                     |      |                 |                               |                       |                   |

## Theme switch

Use the moon or sun beside New review. The initial theme follows the device until a choice is saved locally. The canvas transition originates at the control, covers the viewport, changes the palette and reveals the new workspace. It skips motion for reduced-motion users and ends immediately on resize. The appearance preference is stored separately from client data.

The Codex-generated theme extension uses React, Lucide and the browser Canvas API. The automated Edge workflow checks both directions, reload persistence, edit preservation and the reduced-motion path.
Codex adapted the AI-generated Aurora and Ink Pulse concepts as original SVG mouse cursors with canvas trails. The cursor images are bundled offline. Reduced motion disables trails. Editing fields use a text cursor.
The workspace includes an interactive folder that opens Projects. Codex generated the 3D folder, animated stationery and view transitions. Choose the pencil beside the title to name a project. The name is saved locally and included in the exported project brief. Codex generated the workspace styling, naming feature and associated browser checks.

The optional local account server, QR enrollment UI and related tests were generated by Codex. Run node accounts-browser.cjs after building with Playwright available for an isolated Edge check of registration, authenticator login, recovery login, sign-out and guest separation. The sample account is temporary. See ACCOUNTS.md for limitations and storage details.
Existing guest storage keys and account data are retained for compatibility.

## Look and layout

The layout follows Lumora, a free template from GetLayers (getlayers.ai) licensed for commercial use. Its written design guide was adapted to BriefReady in src/lumora.css; no template code, images or source files are included. The full-width hero, oversized name, pill buttons, dark numbers panel, ruled rows, counting intro and full-screen menu come from that guide.

Moving the mouse over the hero wipes the surface away and shows the client's original message underneath (src/Reveal.tsx). The four big tabs, the status pills and the 3D files share one code: black is confirmed, orange is unclear, a dashed or plain outline is missing.

Select one of the four swatches below the stack to choose the file colour. The finish is a local display preference, separate from project content. Use Show annotations beneath the original request to display solid and dashed underlines.

Device motion preferences or Reduce motion in How it works turn off the entrance sequence, folder motion, pointer trail and liquid theme transition.
Use the sun or moon in the top bar to switch between the light and dark themes.
