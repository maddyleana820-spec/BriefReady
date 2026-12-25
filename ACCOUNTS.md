# BriefReady local accounts

This page covers the optional server on your own computer. The hosted version has separate accounts that sync between devices; the two do not share data. Hosted sessions last 12 hours. The host can see usernames and when you save, but projects are encrypted with a key derived from your password. A client link holds its own encrypted copy of that brief, which the link itself unlocks.

1. Extract the entire account package into a writable folder. Keep the files together. Run **Start BriefReady.cmd** on Windows with Node.js 24 installed. On other platforms run `node server.cjs` from that folder.
2. Keep that terminal open. Visit [BriefReady](http://127.0.0.1:43871/) using this exact address. If a server is already running, use its existing window.
3. Select **Sign in → Create account**. Pick a local username and a unique password of 12–128 characters. Use a test account for judging.
4. Scan the QR with an authenticator app, or add its setup key manually as a time-based token. Verify with a six-digit code within five minutes. Store the six one-time recovery codes privately. Never send the QR, setup key or codes to anyone.
5. Wait for **Saved to account** after editing. Select your account icon to sign out. For the next sign-in enter the password and a fresh authenticator code, or use one recovery code in place of that code. If you just registered, wait for the next code.
6. Close the server with Ctrl+C when finished. Restart from the same folder to reopen the same accounts.

## What is local

Opening index.html or BriefReady.html directly runs guest mode. Each browser origin keeps its own unencrypted guest project library. Signing in loads a separate project library. Nothing migrates automatically. Clear guest data before sharing a device. Use one browser tab per account and wait for saves to finish. Sessions end after 30 minutes or a server restart. Sign out before leaving and close other open tabs.

The optional account server binds only to IPv4 loopback. It uses Node.js 24, SQLite, OTPAuth and QRCode.react. Passwords use salted scrypt. Reviews are encrypted using AES-256-GCM with a password-derived key. The server keeps the separately encrypted authenticator seed and its local key on the same computer. Sessions and pending enrollment are in memory. Single-use recovery codes are stored as hashes. Codes, local account names and reviews do not go to a hosted identity service.

**Limits** This is a local prototype. Anyone with control of the host can access the database and server key. No public hosting, email verification, password reset, multi-device account synchronization or administrator recovery is provided. Losing the password, or losing both authenticator and recovery codes, can lock you out. Clear data removes all projects in the current library, including version history and approvals. Delete a single project from Projects. Downloaded copies, the clipboard and guest storage are separate.

Keep the data folder private. Never share or commit it. For a demonstration, distribute only the clean ZIP, never your used server folder. Do not expose this loopback service to a network. A public version needs a production authentication and deployment review.


