// @vitest-environment node
import { beforeAll, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { TOTP } from "otpauth";
import { check, handle, schema, type Env } from "./app";
let env: Env, db: PGlite;
const site = "https://brief.test";
beforeAll(async () => {
  db = new PGlite();
  for (const s of schema) await db.query(s);
  env = {
    key: "ab".repeat(32),
    query: async (t, v = []) => (await db.query(t, v as any[])).rows as any[],
  };
}, 30000);
async function call(
  route: string,
  body: unknown = {},
  cookie = "",
  extra = {},
) {
  const r = await handle(
    new Request(site + "/api/" + route, {
      method: "POST",
      headers: {
        origin: site,
        "content-type": "application/json",
        cookie,
        "x-real-ip": Math.random() + "",
        ...extra,
      },
      body: JSON.stringify(body),
    }),
    env,
  );
  return {
    status: r.status,
    cookie: r.headers.get("set-cookie")?.split(";")[0] || "",
    raw: r.headers.get("set-cookie") || "",
    ...(await r.json()),
  } as any;
}
const password = "correct horse battery";
const code = (secret: string, shift = 0) =>
  new TOTP({ secret, period: 30, digits: 6, algorithm: "SHA1" }).generate({
    timestamp: Date.now() + shift * 30000,
  });
async function join(name: string) {
  const s = await call("register", { name, password });
  const v = await call("verify", { ticket: s.ticket, code: code(s.secret) });
  return { ...v, secret: s.secret };
}
const lib = (n: string) => ({
  messages: [],
  library: { active: "", projects: [{ id: n }] },
});

it("registers with 2FA, signs in once per code and accepts a recovery code once", async () => {
  const a = await join("asha");
  expect(a.status).toBe(200);
  expect(a.codes).toHaveLength(6);
  expect(a.raw).toMatch(
    /__Host-br_session=.*HttpOnly; SameSite=Strict.*Secure/,
  );
  expect(
    (await call("login", { name: "asha", password, code: code(a.secret) }))
      .status,
  ).toBe(401);
  await db.query("DELETE FROM attempts"); // start a fresh rate-limit window
  const next = code(a.secret, 1);
  const both = await Promise.all(
    [1, 2].map(() => call("login", { name: "asha", password, code: next })),
  );
  expect(both.map((x) => x.status).sort()).toEqual([200, 401]);
  expect(
    (await call("login", { name: "asha", password, code: a.codes[0] })).status,
  ).toBe(200);
  expect(
    (await call("login", { name: "asha", password, code: a.codes[0] })).status,
  ).toBe(401);
  await db.query("DELETE FROM attempts");
  expect(
    (
      await call("login", {
        name: "asha",
        password: "wrong password!",
        code: a.codes[1],
      })
    ).status,
  ).toBe(401);
}, 30000);
it("syncs between devices and refuses to overwrite a newer save", async () => {
  const a = await join("ravi");
  expect(
    (await call("save", { name: "ravi", rev: 0, review: lib("one") }, a.cookie))
      .rev,
  ).toBe(1);
  expect(
    (await call("save", { name: "ravi", rev: 0, review: lib("two") }, a.cookie))
      .status,
  ).toBe(409);
  expect((await call("pull", { rev: 0 }, a.cookie)).review).toEqual(lib("one"));
  expect((await call("pull", { rev: 1 }, a.cookie)).review).toBeUndefined();
  const { rows } = await db.query<any>(
    "SELECT draft FROM accounts WHERE name='ravi'",
  );
  expect(rows[0].draft).not.toContain("one");
  await call("logout", {}, a.cookie);
  expect((await call("session", {}, a.cookie)).name).toBeUndefined();
  expect((await call("pull", { rev: 0 }, a.cookie)).status).toBe(401);
}, 30000);
it("lets a client answer and approve, and proves which brief was approved", async () => {
  const a = await join("meera"),
    b = await join("other");
  const link = await call(
    "share-create",
    { title: "Bakery", brief: "Brief v1", questions: ["Budget?", "Date?"] },
    a.cookie,
  );
  const token = link.token;
  const seen = await call("share-read", { token });
  expect(seen).toMatchObject({
    title: "Bakery",
    brief: "Brief v1",
    owner: "meera",
    answers: null,
  });
  expect((await call("share-answer", { token, answers: ["50k"] })).status).toBe(
    400,
  );
  expect(
    (await call("share-answer", { token, answers: ["50k", ""] })).status,
  ).toBe(200);
  expect(
    (await call("share-approve", { token, name: "Client", agree: false }))
      .status,
  ).toBe(400);
  const ok = await Promise.all(
    [1, 2].map(() =>
      call("share-approve", { token, name: "Client", agree: true }),
    ),
  );
  expect(ok.map((x) => x.status).sort()).toEqual([200, 409]);
  const receipt = ok.find((x) => x.approval)!.approval.receipt;
  expect((await call("receipt", { receipt, brief: "Brief v1" })).valid).toBe(
    true,
  );
  expect((await call("receipt", { receipt, brief: "Brief v2" })).valid).toBe(
    false,
  );
  expect(check(env.key, "x" + receipt)).toBeNull();
  expect(
    (await call("share-answer", { token, answers: ["1", "2"] })).status,
  ).toBe(409);
  await call("share-revoke", { token }, b.cookie);
  expect((await call("share-read", { token })).status).toBe(200);
  await call("share-revoke", { token }, a.cookie);
  expect((await call("share-read", { token })).status).toBe(404);
}, 30000);
it("blocks other sites, guests and password guessing", async () => {
  expect(
    (await call("session", {}, "", { origin: "https://evil.test" })).status,
  ).toBe(403);
  expect(
    (await call("share-create", { title: "x", brief: "x", questions: [] }))
      .status,
  ).toBe(401);
  expect((await call("save", { rev: 0, review: lib("x") })).status).toBe(401);
  const s = await call("register", { name: "zed", password });
  for (let i = 0; i < 5; i++)
    expect(
      (await call("verify", { ticket: s.ticket, code: "abc" })).status,
    ).toBe(400);
  expect(
    (await call("verify", { ticket: s.ticket, code: code(s.secret) })).status,
  ).toBe(400);
  const tries = await Promise.all(
    Array.from({ length: 8 }, () =>
      call("login", {
        name: "victim",
        password: "short" + "x".repeat(10),
        code: "123456",
      }),
    ),
  );
  expect(tries.filter((x) => x.status === 429)).toHaveLength(2);
}, 30000);
