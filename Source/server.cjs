// Loopback only. One local installation owns its account database.
const http = require("node:http");
const { DatabaseSync } = require("node:sqlite");
const {
  randomBytes,
  createHash,
  createCipheriv,
  createDecipheriv,
  scrypt,
  timingSafeEqual,
} = require("node:crypto");
const { promisify } = require("node:util");
const { join } = require("node:path");
const fs = require("node:fs");
const { TOTP, Secret } = require("otpauth");
const port = Number(process.env.BRIEFREADY_PORT || 43871);
const host = "127.0.0.1:" + port;
const origin = "http://" + host;
const dir =
  process.env.BRIEFREADY_DATA ||
  join(
    __dirname,
    require("node:path").basename(__dirname) === "dist" ? "../data" : "data",
  );
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(dir, "reviews.sqlite"));
db.exec(
  "CREATE TABLE IF NOT EXISTS accounts(name TEXT PRIMARY KEY, salt BLOB, verifier BLOB, factor TEXT, backups TEXT, lastStep INTEGER, draft TEXT)",
);
const get = (name) =>
  db.prepare("SELECT * FROM accounts WHERE name=?").get(name);
const keyPath = join(dir, "local.key");
if (!fs.existsSync(keyPath)) {
  if (db.prepare("SELECT COUNT(*) AS n FROM accounts").get().n)
    throw Error("Restore the original local.key before starting.");
  fs.writeFileSync(keyPath, randomBytes(32), { flag: "wx", mode: 0o600 });
}
const master = fs.readFileSync(keyPath);
const page = () => fs.readFileSync(join(__dirname, "index.html"));
const sessions = new Map(),
  pending = new Map(),
  attempts = new Map();
const hash = (text) => createHash("sha256").update(text).digest("hex");
const token = () => randomBytes(32).toString("hex");
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, {
    N: 131072,
    r: 8,
    p: 1,
    maxmem: 192 * 1024 * 1024,
  });
function seal(key, value, label) {
  const iv = randomBytes(12),
    c = createCipheriv("aes-256-gcm", key, iv);
  c.setAAD(Buffer.from(label));
  const data = Buffer.concat([c.update(JSON.stringify(value)), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64");
}
function read(key, value, label) {
  const b = Buffer.from(value, "base64"),
    c = createDecipheriv("aes-256-gcm", key, b.subarray(0, 12));
  c.setAAD(Buffer.from(label));
  c.setAuthTag(b.subarray(12, 28));
  return JSON.parse(
    Buffer.concat([c.update(b.subarray(28)), c.final()]).toString(),
  );
}
function otp(name, secret) {
  return new TOTP({
    issuer: "BriefReady",
    label: name,
    secret,
    period: 30,
    digits: 6,
    algorithm: "SHA1",
  });
}
function check(name, secret, code) {
  if (!/^\d{6}$/.test(code)) return -1;
  const timestamp = Date.now(),
    delta = otp(name, secret).validate({ token: code, timestamp, window: 1 });
  return delta === null ? -1 : Math.floor(timestamp / 30000) + delta;
}
const ttl = 30 * 60 * 1000;
function clean() {
  for (const map of [pending, sessions, attempts])
    for (const [id, v] of map) if (v.expires <= Date.now()) map.delete(id);
}
setInterval(clean, 30000).unref();
function limit(id, cap) {
  const item = attempts.get(id) || { expires: Date.now() + 60000, count: 0 };
  attempts.set(id, item);
  return ++item.count > cap;
}
let working = false;
http
  .createServer(async (req, res) => {
    const reply = (status, value) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(value));
    };
    const fail = (message, status = 400) => reply(status, { error: message });
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    );
    try {
      if (req.headers.host !== host) return fail("Invalid host", 403);
      if (req.method === "GET" && req.url === "/") {
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
        res.end(page());
        return;
      }
      if (req.url === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (
        req.method !== "POST" ||
        req.headers.origin !== origin ||
        req.headers["content-type"] !== "application/json"
      )
        return fail("Open BriefReady on its local address.", 403);
      let size = 0;
      const parts = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 12000000)
          return fail("Draft too large. Export a copy.", 413);
        parts.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(parts).toString());
      clean();
      const id = hash(
        (req.headers.cookie || "").match(
          /(?:^|; )br_session=([a-f0-9]{64})/,
        )?.[1] || "",
      );
      const session = sessions.get(id);
      const route = req.url;
      if (route === "/api/session") {
        if (!session) return reply(200, {});
        const draft = get(session.name).draft;
        return reply(200, {
          name: session.name,
          expires: session.expires,
          review: draft ? read(session.key, draft, session.name) : null,
        });
      }
      if (route === "/api/logout") {
        sessions.delete(id);
        res.setHeader(
          "Set-Cookie",
          "br_session=; Path=/; SameSite=Strict; HttpOnly; Max-Age=0",
        );
        return reply(200, {});
      }
      if (route === "/api/save") {
        if (!session || session.name !== body.name)
          return fail("Sign in again.", 401);
        if (!body.review || !Array.isArray(body.review.messages))
          return fail("Invalid review");
        db.prepare("UPDATE accounts SET draft=? WHERE name=?").run(
          seal(session.key, body.review, session.name),
          session.name,
        );
        return reply(200, { expires: session.expires });
      }
      if (!["/api/register", "/api/verify", "/api/login"].includes(route))
        return fail("Unknown request", 404);
      if (working)
        return fail("Another login is processing. Try again in a moment.", 429);
      if (limit("global", 30))
        return fail("Please wait a minute before trying again.", 429);
      const code = String(body.code || "").trim();
      let name, keys, codes;
      if (route === "/api/verify") {
        const entry = pending.get(body.ticket);
        if (!entry) return fail("Setup expired. Start a new registration.");
        if (++entry.tries > 5) {
          pending.delete(body.ticket);
          return fail("Start a new registration.");
        }
        name = entry.name;
        keys = entry.keys;
        const step = check(name, entry.secret, code);
        if (step < 0)
          return fail("Check the six digits and your device clock.");
        if (get(name)) return fail("Name already registered. Sign in instead.");
        pending.delete(body.ticket);
        codes = Array.from({ length: 6 }, () =>
          randomBytes(10).toString("hex"),
        );
        db.prepare("INSERT INTO accounts VALUES(?,?,?,?,?,?,NULL)").run(
          name,
          entry.salt,
          keys.subarray(0, 32),
          seal(master, entry.secret, name),
          JSON.stringify(codes.map(hash)),
          step,
        );
      } else {
        name = String(body.name || "")
          .trim()
          .toLowerCase();
        if (!/^[a-z0-9_.-]{3,32}$/.test(name))
          return fail(
            "Use 3–32 letters, digits, periods, underscores or hyphens.",
          );
        if (
          typeof body.password !== "string" ||
          body.password.length < 12 ||
          body.password.length > 128
        )
          return fail("Use a password of 12–128 characters.");
        if (limit("user:" + name, 6))
          return fail("Please wait a minute before trying again.", 429);
        const row = get(name),
          salt = row?.salt || randomBytes(16);
        working = true;
        try {
          keys = await derive(body.password, salt);
        } finally {
          working = false;
        }
        if (route === "/api/register") {
          if (row)
            return fail("Username unavailable. Pick another or sign in.");
          const secret = new Secret({ size: 20 }).base32,
            ticket = token();
          pending.set(ticket, {
            name,
            salt,
            keys,
            secret,
            tries: 0,
            expires: Date.now() + 300000,
          });
          return reply(200, {
            ticket,
            secret,
            uri: otp(name, secret).toString(),
          });
        }
        const invalid = () =>
          fail(
            "Check your username, password and code. Use a fresh code or an unused recovery code.",
            401,
          );
        if (!row || !timingSafeEqual(keys.subarray(0, 32), row.verifier))
          return invalid();
        const step = check(name, read(master, row.factor, name), code);
        if (step > row.lastStep)
          db.prepare("UPDATE accounts SET lastStep=? WHERE name=?").run(
            step,
            name,
          );
        else {
          const backups = JSON.parse(row.backups),
            index = backups.indexOf(hash(code.toLowerCase()));
          if (index < 0) return invalid();
          backups.splice(index, 1);
          db.prepare("UPDATE accounts SET backups=? WHERE name=?").run(
            JSON.stringify(backups),
            name,
          );
        }
      }
      const sid = token();
      sessions.delete(id);
      sessions.set(hash(sid), {
        name,
        key: keys.subarray(32),
        expires: Date.now() + ttl,
      });
      res.setHeader(
        "Set-Cookie",
        "br_session=" +
          sid +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=1800",
      );
      return reply(200, { name, codes });
    } catch {
      return fail("Request failed. Check the local server and try again.", 500);
    }
  })
  .listen(port, "127.0.0.1", () =>
    console.log("BriefReady is ready at " + origin + "/"),
  );
