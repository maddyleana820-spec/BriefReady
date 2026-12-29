# Testing

Last run: 29 December 2026, on Windows 11 with Node.js 24 and Microsoft Edge.

## Automatic tests

141 tests pass (`cd Source && npm test`). They cover the rules, briefs, quotes, changes, sync, client links, receipts, the demo, Gmail sign-in, the AI safety checks, invoices, earnings, reminders, delivery sign-off, quote comparison, and clear yes or no replies. Gmail import was checked in a browser with a stand-in for Google, not yet with a real Google account. The server tests run against a real Postgres engine in memory. GitHub Actions is set up to run the tests and the build on every push.

## Browser checks

Scripts drove a real Edge browser against a local copy of the site at desktop and phone size, with no page errors:

- Paste a WhatsApp chat, choose the client, analyse, mark something not wanted.
- Sign up with an authenticator code, price the work, send a client link.
- Client on a phone-sized screen: answer, approve, copy the UPI ID.
- Freelancer: receive answers, record the approval, mark the advance received, reload.
- The no-sign-in demo from first answer to approved change, including the receipt.
- PDF export with a Hindi and emoji title.
- AI screens, using a stand-in AI with fixed replies.
- On the live site with real Gemini: questions about a budget, pricing and the website, client replies in English and Hinglish, missed details, and one made-up chat screenshot. This was a handful of tries, not a measured score. Google was sometimes too busy to answer, and the rules answered instead.

Before these last changes, the live site also answered 476 requests from ten simulated visitors with no failures.

## How accurate the rules are

| Set | Result | What it means |
|---|---|---|
| 30 unseen messages | 64 of 74 requests confirmed, 20 of 22 traps avoided | Written and locked before the last rule changes, and not used to change them. The rules before those changes scored 58 and 19. The fairest number here. |
| 30 older messages | 72 of 72, 18 of 18 | Unseen at first, when they scored 62 and 15. Their mistakes then guided the last rule changes, so this only catches breakage. |
| 24 English messages | 87 of 91 | Used while writing the rules, so it only catches breakage. |
| 10 Hinglish or Hindi messages | 31 of 38 | Same as above. |

An earlier finals version scored 89 and 36. The scores fell because the rules now ask in doubtful cases instead of confirming. All of these messages were written by AI, not by real clients. The site lists every mistake under **How accurate it is**. To repeat the older check, run `node benchmark/run.ts` in `Source`.

## Not tested

- Real clients or freelancers
- How accurate Gemini is over many messages, and any real Claude replies
- A real microphone, or a real UPI payment
- A physical phone, Safari or Firefox
