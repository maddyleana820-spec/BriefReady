// Hosted accounts, sync and client links. Runs as one Vercel function.
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createPrivateKey,
  createPublicKey,
  hkdfSync,
  randomBytes,
  scrypt,
  sign,
  timingSafeEqual,
  verify,
} from "node:crypto";
import { Secret, TOTP } from "otpauth";
import { chat, find, readImage, type AI } from "./ai.js";
import { demo, demoChange, maker } from "../src/demo.js";
import { replyFrom } from "../src/transfer.js";

export type Row = Record<string, any>;
export type Query = (text: string, values?: unknown[]) => Promise<Row[]>;
export type Env = {
  query: Query;
  key: string;
  ai?: AI;
  /** Whose AI it is, for the notice beside it. */
  by?: "Claude" | "Gemini";
  /** Google sign-in for Gmail. Without it the Gmail option stays hidden. */
  google?: { id: string; secret: string; api?: string };
};

const HOUR = 3600000;
const SESSION = 12 * HOUR;
const LINK = 30 * 24 * HOUR;
const DEMO = 2 * HOUR;
// Registration never allows a space, so nobody can sign in as this owner.
const GUEST = "demo freelancer";
const LIMIT = 4_000_000; // Vercel rejects bodies over 4.5 MB.

export const schema = [
  `CREATE TABLE IF NOT EXISTS accounts(name text PRIMARY KEY, salt text NOT NULL, verifier text NOT NULL, factor text NOT NULL, backups text[] NOT NULL, last_step integer NOT NULL, draft text, rev integer NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS sessions(id text PRIMARY KEY, name text NOT NULL REFERENCES accounts(name) ON DELETE CASCADE, key text NOT NULL, expires double precision NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS pending(id text PRIMARY KEY, data text NOT NULL, tries integer NOT NULL DEFAULT 0, expires double precision NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS attempts(id text PRIMARY KEY, count integer NOT NULL, expires double precision NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shares(id text PRIMARY KEY, owner text NOT NULL REFERENCES accounts(name) ON DELETE CASCADE, data text NOT NULL, answers text, approval text, expires double precision NOT NULL)`,
  `ALTER TABLE shares ADD COLUMN IF NOT EXISTS live text`,
  `ALTER TABLE shares ADD COLUMN IF NOT EXISTS opened double precision`,
  `CREATE TABLE IF NOT EXISTS changes(id text PRIMARY KEY, share text NOT NULL REFERENCES shares(id) ON DELETE CASCADE, data text NOT NULL, decision text, made double precision NOT NULL)`,
];

const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const token = () => randomBytes(32).toString("hex");
const isToken = (v: unknown): v is string =>
  typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const keyFor = (secret: string, use: string) =>
  Buffer.from(
    hkdfSync("sha256", Buffer.from(secret, "hex"), "briefready", use, 32),
  );

export function seal(key: Buffer, value: unknown, label: string) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(label));
  const data = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
export function unseal(key: Buffer, value: string, label: string) {
  const b = Buffer.from(value, "base64"),
    c = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12), {
      authTagLength: 16,
    });
  c.setAAD(Buffer.from(label));
  c.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([c.update(b.subarray(28)), c.final()]).toString(),
  );
}
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((ok, no) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (e, k) => (e ? no(e) : ok(k)),
    ),
  );
const otp = (name: string, secret: string) =>
  new TOTP({
    issuer: "BriefReady",
    label: name,
    secret,
    period: 30,
    digits: 6,
    algorithm: "SHA1",
  });
function step(name: string, secret: string, code: string) {
  if (!/^\d{6}$/.test(code)) return -1;
  const timestamp = Date.now(),
    delta = otp(name, secret).validate({ token: code, timestamp, window: 1 });
  return delta === null ? -1 : Math.floor(timestamp / 30000) + delta;
}

// Approval receipts are signed with an Ed25519 key derived from the server key.
function signer(master: string) {
  const pkcs8 = Buffer.concat([
    Buffer.from("302e020100300506032b657004220420", "hex"),
    keyFor(master, "receipts"),
  ]);
  return createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" });
}
export type Receipt = { link: string; brief: string; name: string; at: string };
export function issue(master: string, r: Receipt) {
  const body = Buffer.from(JSON.stringify(r)).toString("base64url");
  return (
    body +
    "." +
    sign(null, Buffer.from(body), signer(master)).toString("base64url")
  );
}
export function check(master: string, receipt: string): Receipt | null {
  const [body, mark, extra] = receipt.split(".");
  if (!body || !mark || extra !== undefined) return null;
  try {
    return verify(
      null,
      Buffer.from(body),
      createPublicKey(signer(master)),
      Buffer.from(mark, "base64url"),
    )
      ? JSON.parse(Buffer.from(body, "base64url").toString())
      : null;
  } catch {
    return null;
  }
}

class Problem extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}
const text = (v: unknown, max: number, what: string) => {
  if (typeof v !== "string" || !v.trim() || v.length > max)
    throw new Problem("Check the " + what + ".");
  return v.trim();
};
const checklist = (v: unknown) => {
  if (!Array.isArray(v) || v.length > 40)
    throw new Problem("Check the list of work.");
  return v.map((x) => text(x, 400, "list of work"));
};

export async function handle(request: Request, env: Env): Promise<Response> {
  const { query } = env;
  const url = new URL(request.url);
  const secure = url.protocol === "https:";
  const cookie = secure ? "__Host-br_session" : "br_session";
  const headers = new Headers({
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  const reply = (value: unknown, status = 200) =>
    new Response(JSON.stringify(value), { status, headers });
  const setCookie = (value: string, age: number) =>
    headers.set(
      "Set-Cookie",
      `${cookie}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${secure ? "; Secure" : ""}`,
    );
  const now = Date.now();
  async function limit(id: string, cap: number, ms = 60000) {
    const [r] = await query(
      `INSERT INTO attempts VALUES($1,1,$2) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN attempts.expires<=$3 THEN 1 ELSE attempts.count+1 END, expires=CASE WHEN attempts.expires<=$3 THEN $2 ELSE attempts.expires END RETURNING count`,
      [id, now + ms, now],
    );
    if (r.count > cap)
      throw new Problem("Please wait a minute before trying again.", 429);
  }
  try {
    if (
      request.method !== "POST" ||
      request.headers.get("origin") !== url.origin ||
      request.headers.get("content-type") !== "application/json"
    )
      throw new Problem("Open BriefReady on its own address.", 403);
    const raw = await request.text();
    if (Buffer.byteLength(raw) > LIMIT)
      throw new Problem(
        "Your projects are too large to sync. Download a backup and delete old versions.",
        413,
      );
    let body: Row;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new Problem("Invalid request");
    }
    if (!body || typeof body !== "object") throw new Problem("Invalid request");
    const route = url.pathname.replace(/^\/api\//, "");
    const ip =
      "ip:" + hash(request.headers.get("x-real-ip") || "local").slice(0, 24);

    const sid = (request.headers.get("cookie") || "").match(
      new RegExp("(?:^|; )" + cookie + "=([a-f0-9]{64})(?:;|$)"),
    )?.[1];
    async function session() {
      if (!sid) return null;
      const [row] = await query(
        "SELECT name,key,expires FROM sessions WHERE id=$1 AND expires>$2",
        [hash(sid), now],
      );
      if (!row) return null;
      return {
        name: row.name as string,
        expires: row.expires as number,
        key: Buffer.from(
          unseal(keyFor(sid, "session"), row.key, row.name),
          "base64",
        ),
      };
    }
    async function member() {
      const s = await session();
      if (!s) throw new Problem("Sign in again.", 401);
      return s;
    }
    async function shared() {
      if (!isToken(body.token))
        throw new Problem("This link is not valid.", 404);
      const [row] = await query(
        "SELECT * FROM shares WHERE id=$1 AND expires>$2",
        [hash(body.token), now],
      );
      if (!row)
        throw new Problem("This link has expired or was turned off.", 404);
      const key = keyFor(body.token, "share");
      return { row, key, data: unseal(key, row.data, row.id) };
    }
    async function room() {
      const { row, key, data } = await shared();
      const changes = await query(
        "SELECT * FROM changes WHERE share=$1 ORDER BY made",
        [row.id],
      );
      const open = (v: string | null) => (v ? unseal(key, v, row.id) : null);
      return {
        ...data,
        owner: data.by || row.owner,
        expires: row.expires,
        opened: row.opened,
        answers: open(row.answers),
        approval: open(row.approval),
        live: open(row.live),
        now,
        changes: changes.map((c) => ({
          ...unseal(key, c.data, c.id),
          decision: c.decision ? unseal(key, c.decision, c.id) : null,
        })),
      };
    }

    if (route === "session") {
      const s = await session();
      if (!s) return reply({});
      const [a] = await query("SELECT draft,rev FROM accounts WHERE name=$1", [
        s.name,
      ]);
      return reply({
        name: s.name,
        expires: s.expires,
        rev: a.rev,
        review: a.draft ? unseal(s.key, a.draft, s.name) : null,
      });
    }
    if (route === "logout") {
      if (sid) await query("DELETE FROM sessions WHERE id=$1", [hash(sid)]);
      setCookie("", 0);
      return reply({});
    }
    if (route === "pull") {
      const s = await member();
      const [a] = await query("SELECT rev FROM accounts WHERE name=$1", [
        s.name,
      ]);
      if (a.rev === body.rev) return reply({ rev: a.rev });
      const [full] = await query(
        "SELECT draft,rev FROM accounts WHERE name=$1",
        [s.name],
      );
      return reply({
        rev: full.rev,
        review: full.draft ? unseal(s.key, full.draft, s.name) : null,
      });
    }
    if (route === "save") {
      const s = await member();
      if (s.name !== body.name) throw new Problem("Sign in again.", 401);
      if (
        !Array.isArray(body.review?.library?.projects) ||
        !Number.isInteger(body.rev)
      )
        throw new Problem("Invalid review");
      const [a] = await query(
        "UPDATE accounts SET draft=$1,rev=rev+1 WHERE name=$2 AND rev=$3 RETURNING rev",
        [seal(s.key, body.review, s.name), s.name, body.rev],
      );
      if (!a)
        throw new Problem("Another device saved first. Merging changes.", 409);
      return reply({ rev: a.rev, expires: s.expires });
    }

    if (route === "register" || route === "login") {
      await limit(ip, 20);
      const name = String(body.name || "")
        .trim()
        .toLowerCase();
      if (!/^[a-z0-9_.-]{3,32}$/.test(name))
        throw new Problem(
          "Use 3–32 letters, digits, periods, underscores or hyphens.",
        );
      if (
        typeof body.password !== "string" ||
        body.password.length < 12 ||
        body.password.length > 128
      )
        throw new Problem("Use a password of 12–128 characters.");
      await limit("user:" + name, 6);
      const [row] = await query("SELECT * FROM accounts WHERE name=$1", [name]);
      if (route === "register") {
        if (row)
          throw new Problem("Username unavailable. Pick another or sign in.");
        await query("DELETE FROM pending WHERE expires<=$1", [now]);
        await query("DELETE FROM attempts WHERE expires<=$1", [now]);
        const salt = randomBytes(16),
          keys = await derive(body.password, salt),
          secret = new Secret({ size: 20 }).base32,
          ticket = token();
        await query("INSERT INTO pending(id,data,expires) VALUES($1,$2,$3)", [
          hash(ticket),
          seal(
            keyFor(ticket, "pending"),
            {
              name,
              secret,
              salt: salt.toString("base64"),
              keys: keys.toString("base64"),
            },
            "pending",
          ),
          now + 300000,
        ]);
        return reply({ ticket, secret, uri: otp(name, secret).toString() });
      }
      const invalid = new Problem(
        "Check your username, password and code. Use a fresh code or an unused recovery code.",
        401,
      );
      const code = String(body.code || "").trim();
      const keys = await derive(
        body.password,
        row ? Buffer.from(row.salt, "base64") : randomBytes(16),
      );
      if (
        !row ||
        !timingSafeEqual(
          keys.subarray(0, 32),
          Buffer.from(row.verifier, "base64"),
        )
      )
        throw invalid;
      const at = step(
        name,
        unseal(keyFor(env.key, "factors"), row.factor, name),
        code,
      );
      // Each code works once, even if two requests arrive together.
      const used =
        at >= 0
          ? await query(
              "UPDATE accounts SET last_step=$1 WHERE name=$2 AND last_step<$1 RETURNING name",
              [at, name],
            )
          : await query(
              "UPDATE accounts SET backups=array_remove(backups,$1) WHERE name=$2 AND $1=ANY(backups) RETURNING name",
              [hash(code.toLowerCase()), name],
            );
      if (!used.length) throw invalid;
      await start(name, keys);
      return reply({ name });
    }
    if (route === "verify") {
      await limit(ip, 20);
      if (!isToken(body.ticket))
        throw new Problem("Setup expired. Start a new registration.");
      const id = hash(body.ticket);
      const [entry] = await query(
        "UPDATE pending SET tries=tries+1 WHERE id=$1 AND expires>$2 AND tries<5 RETURNING data",
        [id, now],
      );
      if (!entry) throw new Problem("Setup expired. Start a new registration.");
      const d = unseal(keyFor(body.ticket, "pending"), entry.data, "pending");
      const at = step(d.name, d.secret, String(body.code || "").trim());
      if (at < 0)
        throw new Problem("Check the six digits and your device clock.");
      const keys = Buffer.from(d.keys, "base64");
      const codes = Array.from({ length: 6 }, () =>
        randomBytes(10).toString("hex"),
      );
      const made = await query(
        "INSERT INTO accounts(name,salt,verifier,factor,backups,last_step) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING name",
        [
          d.name,
          d.salt,
          keys.subarray(0, 32).toString("base64"),
          seal(keyFor(env.key, "factors"), d.secret, d.name),
          codes.map(hash),
          at,
        ],
      );
      await query("DELETE FROM pending WHERE id=$1", [id]);
      if (!made.length)
        throw new Problem("Name already registered. Sign in instead.");
      await start(d.name, keys);
      return reply({ name: d.name, codes });
    }

    if (route === "share-create") {
      const s = await member();
      await limit("share:" + s.name, 20, HOUR);
      const title = text(body.title, 200, "project name");
      const brief = text(body.brief, 60000, "brief");
      if (
        !Array.isArray(body.questions) ||
        body.questions.length > 30 ||
        !body.questions.every(
          (q: unknown) => typeof q === "string" && q.length <= 600,
        )
      )
        throw new Problem("Check the selected questions.");
      const files = body.files ?? [];
      if (
        !Array.isArray(files) ||
        files.length > 120 ||
        !files.every(
          (f: Row) =>
            typeof f?.label === "string" &&
            f.label.length <= 400 &&
            ["Confirmed", "Unclear", "Missing"].includes(f.status) &&
            Number.isInteger(f.q),
        )
      )
        throw new Problem("Check the project findings.");
      const quote = body.quote ?? null;
      if (quote && JSON.stringify(quote).length > 20000)
        throw new Problem("The quote is too long.");
      const by = body.by ? text(body.by, 80, "business name") : "";
      const content = {
        by,
        title,
        brief,
        questions: body.questions,
        files: files.map((f: Row) => ({
          label: f.label,
          status: f.status,
          q: f.q,
        })),
        quote,
      };
      await query("DELETE FROM shares WHERE expires<=$1", [now]);
      // Keep the same link while nothing is approved, so an open page updates itself.
      if (isToken(body.token)) {
        const id = hash(body.token);
        const [kept] = await query(
          "UPDATE shares SET data=$1,answers=NULL,live=NULL,expires=$2 WHERE id=$3 AND owner=$4 AND approval IS NULL RETURNING id",
          [
            seal(keyFor(body.token, "share"), content, id),
            now + LINK,
            id,
            s.name,
          ],
        );
        if (kept) return reply({ token: body.token, expires: now + LINK });
      }
      const secret = token(),
        id = hash(secret);
      await query(
        "INSERT INTO shares(id,owner,data,expires) VALUES($1,$2,$3,$4)",
        [id, s.name, seal(keyFor(secret, "share"), content, id), now + LINK],
      );
      return reply({ token: secret, expires: now + LINK });
    }
    if (route === "share-revoke") {
      const s = await member();
      if (!isToken(body.token)) throw new Problem("Invalid link");
      await query("DELETE FROM shares WHERE id=$1 AND owner=$2", [
        hash(body.token),
        s.name,
      ]);
      return reply({});
    }
    if (route === "share-read") {
      await limit("read:" + ip, 600);
      // Only the client's page says it is the client. The freelancer also reads this.
      if (body.client === true && isToken(body.token))
        await query(
          "UPDATE shares SET opened=$1 WHERE id=$2 AND opened IS NULL AND expires>$1",
          [now, hash(body.token)],
        );
      return reply(await room());
    }
    // A demo needs no account. Its wording is fixed in src/demo.ts.
    if (route === "demo-create") {
      await limit("demo:" + ip, 20, HOUR);
      await limit("demo-day", 3000, 24 * HOUR);
      await query("DELETE FROM shares WHERE expires<=$1", [now]);
      await query(
        "INSERT INTO accounts(name,salt,verifier,factor,backups,last_step) VALUES($1,'','','','{}',0) ON CONFLICT DO NOTHING",
        [GUEST],
      );
      const secret = token(),
        id = hash(secret);
      await query(
        "INSERT INTO shares(id,owner,data,expires) VALUES($1,$2,$3,$4)",
        [
          id,
          GUEST,
          seal(
            keyFor(secret, "share"),
            { by: maker, replies: [], ...demo() },
            id,
          ),
          now + DEMO,
        ],
      );
      return reply({ token: secret, expires: now + DEMO });
    }
    if (route === "demo-update" || route === "demo-change") {
      await limit("write:" + ip, 60);
      const { row, key, data } = await shared();
      if (row.owner !== GUEST)
        throw new Problem("This link is not valid.", 404);
      if (route === "demo-change") {
        const change = demoChange(),
          id = hash(row.id + change.id);
        await query(
          "INSERT INTO changes(id,share,data,made) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING",
          [id, row.id, seal(key, change, id), now],
        );
        return reply(await room());
      }
      if (!row.answers) throw new Problem("Answer a question first.");
      const { list } = unseal(key, row.answers, row.id);
      const replies = [
        ...data.replies,
        replyFrom(data.questions, list).slice(0, 5000),
      ].slice(-3);
      const done = await query(
        "UPDATE shares SET data=$1,answers=NULL,live=NULL WHERE id=$2 AND approval IS NULL AND data=$3 RETURNING id",
        [
          seal(key, { by: maker, replies, ...demo(replies) }, row.id),
          row.id,
          row.data,
        ],
      );
      if (!done.length)
        throw new Problem("This brief is already approved.", 409);
      return reply(await room());
    }
    // The client's page says which files are filled in, never the unsent words.
    if (route === "share-live") {
      await limit("read:" + ip, 600);
      const { row, key, data } = await shared();
      if (
        !Array.isArray(body.states) ||
        !body.states.every((v: unknown) =>
          ["", "Confirmed", "Unclear"].includes(v as string),
        )
      )
        throw new Problem("Invalid request");
      // The brief was just updated: send it, and wait for matching answers.
      if (body.states.length !== data.questions.length)
        return reply(await room());
      await query("UPDATE shares SET live=$1 WHERE id=$2", [
        seal(key, { states: body.states, at: now }, row.id),
        row.id,
      ]);
      return reply(await room());
    }
    if (route === "share-change") {
      const s = await member();
      await limit("change:" + s.name, 60, HOUR);
      const { row, key } = await shared();
      if (row.owner !== s.name)
        throw new Problem("This link is not valid.", 404);
      const change = {
        id: text(body.id, 64, "change request"),
        doc: text(body.doc, 4000, "change request"),
        text: text(body.text, 400, "description"),
        total: Number(body.total),
        days: Number(body.days),
        // A list of finished work asks for a delivery sign-off, not for money.
        ...(body.items === undefined ? {} : { items: checklist(body.items) }),
      };
      if (
        !(change.items
          ? change.total === 0 && change.items.length
          : change.total > 0 && change.total <= 1e9) ||
        !Number.isInteger(change.days) ||
        change.days < 0 ||
        change.days > 365
      )
        throw new Problem("Check the price and the extra days.");
      const id = hash(row.id + change.id);
      await query(
        "INSERT INTO changes(id,share,data,made) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING",
        [id, row.id, seal(key, change, id), now],
      );
      return reply({});
    }
    if (route === "share-decide") {
      await limit("write:" + ip, 60);
      const { row, key } = await shared();
      const name = text(body.name, 100, "name");
      if (typeof body.ok !== "boolean") throw new Problem("Invalid request");
      const id = hash(row.id + text(body.id, 64, "change request"));
      const [c] = await query("SELECT * FROM changes WHERE id=$1", [id]);
      if (!c) throw new Problem("This change request was not found.", 404);
      const at = new Date().toISOString();
      const change = unseal(key, c.data, id);
      const missing: string[] =
        body.missing === undefined ? [] : checklist(body.missing);
      if (
        missing.some((x) => !change.items?.includes(x)) ||
        (change.items && body.ok === missing.length > 0)
      )
        throw new Problem("Tick what is finished, or say what is missing.");
      const decision = {
        ok: body.ok,
        name,
        at,
        ...(change.items ? { missing } : {}),
        receipt: body.ok
          ? issue(env.key, {
              link: row.id.slice(0, 16),
              brief: hash(change.doc),
              name,
              at,
            })
          : "",
      };
      const done = await query(
        "UPDATE changes SET decision=$1 WHERE id=$2 AND decision IS NULL RETURNING id",
        [seal(key, decision, id), id],
      );
      if (!done.length)
        throw new Problem("This change was already answered.", 409);
      return reply(await room());
    }
    if (route === "ai") return reply({ on: !!env.ai, by: env.by });
    if (route === "gmail") return reply({ id: env.google?.id });
    // Google needs a server to finish sign-in. The result goes straight to the
    // browser, which reads Gmail itself. Nothing here is stored or logged.
    if (route === "gmail-connect" || route === "gmail-disconnect") {
      await limit("gmail:" + ip, 20);
      if (!env.google) throw new Problem("Gmail is not set up on this site.");
      const ask = (path: string, fields: Record<string, string>) =>
        fetch((env.google!.api || "https://oauth2.googleapis.com") + path, {
          method: "POST",
          body: new URLSearchParams(fields),
          signal: AbortSignal.timeout(10000),
        }).catch(() => null);
      if (route === "gmail-disconnect") {
        const r = await ask("/revoke", {
          token: text(body.token, 4000, "Gmail connection"),
        });
        return reply({ done: !!r?.ok });
      }
      const r = await ask("/token", {
        grant_type: "authorization_code",
        client_id: env.google.id,
        client_secret: env.google.secret,
        redirect_uri: url.origin + "/",
        code: text(body.code, 2000, "Google sign-in"),
        code_verifier: text(body.verifier, 128, "Google sign-in"),
      });
      const got = r?.ok ? await r.json().catch(() => null) : null;
      if (!got?.access_token)
        throw new Problem("Google did not finish the sign-in. Try again.", 502);
      return reply({
        token: got.access_token,
        seconds: Number(got.expires_in) || 3600,
        scope: String(got.scope || ""),
      });
    }
    if (route === "read-image") {
      await limit("ai:" + ip, 12);
      if (!env.ai) return reply({ off: true });
      await limit("ai-day", 400, 24 * HOUR);
      if (
        typeof body.image !== "string" ||
        !/^[A-Za-z0-9+/]+=*$/.test(body.image) ||
        body.image.length > 3_000_000
      )
        throw new Problem("Choose a smaller screenshot.");
      try {
        return reply(await readImage(env.ai, body.image));
      } catch (e) {
        console.error("AI:", e instanceof Error ? e.message : e);
        return reply({ off: true });
      }
    }
    if (route === "chat" || route === "find") {
      await limit("ai:" + ip, 12);
      if (!env.ai) return reply({ off: true });
      // One shared daily cap, so a public page cannot run up a bill.
      await limit("ai-day", 400, 24 * HOUR);
      const messages = body.messages;
      if (
        !Array.isArray(messages) ||
        // Briefly can chat before there is a project.
        (route === "find" && !messages.length) ||
        !messages.every((m: unknown) => typeof m === "string") ||
        messages.join("").length > 16000
      )
        throw new Problem("Open a project with a client message first.");
      const facts = typeof body.facts === "string" ? body.facts : "";
      if (facts.length > 20000) throw new Problem("This project is too long.");
      const question =
        route === "chat" ? text(body.question, 1000, "question") : "";
      try {
        return reply(
          route === "find"
            ? await find(env.ai, messages, facts)
            : await chat(
                env.ai,
                messages,
                facts,
                question,
                Array.isArray(body.history) ? body.history : [],
              ),
        );
      } catch (e) {
        // The browser then answers from the built-in rules and says so.
        console.error("AI:", e instanceof Error ? e.message : e);
        return reply({ off: true });
      }
    }
    if (route === "share-answer") {
      await limit("write:" + ip, 60);
      const { row, key, data } = await shared();
      if (
        !Array.isArray(body.answers) ||
        body.answers.length !== data.questions.length ||
        !body.answers.every(
          (a: unknown) => typeof a === "string" && a.length <= 1000,
        ) ||
        !body.answers.some((a: string) => a.trim())
      )
        throw new Problem("Answer at least one question.");
      const answers = {
        list: body.answers.map((a: string) => a.trim()),
        at: new Date().toISOString(),
      };
      const done = await query(
        "UPDATE shares SET answers=$1 WHERE id=$2 AND approval IS NULL AND data=$3 RETURNING id",
        [seal(key, answers, row.id), row.id, row.data],
      );
      if (!done.length)
        throw new Problem("This brief is already approved.", 409);
      return reply({ answers });
    }
    if (route === "share-approve") {
      await limit("write:" + ip, 60);
      const { row, key, data } = await shared();
      const name = text(body.name, 100, "name");
      if (body.agree !== true) throw new Problem("Tick the approval box.");
      // The brief can be updated while the page is open. Sign only what was shown.
      if (body.brief !== data.brief)
        throw new Problem(
          "The brief was just updated. Read the new version, then approve.",
          409,
        );
      const at = new Date().toISOString();
      const approval = {
        name,
        at,
        receipt: issue(env.key, {
          link: row.id.slice(0, 16),
          brief: hash(data.brief),
          name,
          at,
        }),
      };
      const done = await query(
        "UPDATE shares SET approval=$1 WHERE id=$2 AND approval IS NULL AND data=$3 RETURNING id",
        [seal(key, approval, row.id), row.id, row.data],
      );
      if (!done.length)
        throw new Problem("This brief is already approved.", 409);
      return reply({ approval });
    }
    if (route === "receipt") {
      await limit("read:" + ip, 120);
      const r = check(env.key, String(body.receipt || "").slice(0, 2000));
      return reply({
        valid:
          !!r && typeof body.brief === "string" && r.brief === hash(body.brief),
        receipt: r,
      });
    }
    throw new Problem("Unknown request", 404);
  } catch (e) {
    if (e instanceof Problem) return reply({ error: e.message }, e.status);
    console.error(
      e instanceof Error ? e.name + ": " + e.message : "Unknown error",
    );
    return reply(
      { error: "Something went wrong. Try again in a moment." },
      500,
    );
  }

  async function start(name: string, keys: Buffer) {
    const id = token();
    await query("DELETE FROM sessions WHERE expires<=$1", [now]);
    await query("INSERT INTO sessions VALUES($1,$2,$3,$4)", [
      hash(id),
      name,
      seal(keyFor(id, "session"), keys.subarray(32).toString("base64"), name),
      now + SESSION,
    ]);
    setCookie(id, SESSION / 1000);
  }
}
