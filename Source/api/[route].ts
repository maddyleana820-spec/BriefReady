import { neon } from "@neondatabase/serverless";
import { handle, schema, type Env } from "../cloud/app.js";
import { provider } from "../cloud/provider.js";
let ready: Promise<Env> | undefined;
async function setup(): Promise<Env> {
  const url = process.env.DATABASE_URL,
    key = process.env.BRIEFREADY_KEY || "";
  if (!url || !/^[a-f0-9]{64}$/.test(key))
    throw Error("DATABASE_URL and BRIEFREADY_KEY are required");
  const sql = neon(url);
  const query: Env["query"] = (text, values = []) =>
    sql.query(text, values) as Promise<Record<string, any>[]>;
  for (const statement of schema)
    await query(statement).catch((e) => {
      // Two cold starts can create the same table at once.
      if (!["23505", "42P07"].includes(e?.code)) throw e;
    });
  const id = process.env.GOOGLE_CLIENT_ID?.trim(),
    secret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return {
    query,
    key,
    ...provider(process.env),
    google: id && secret ? { id, secret } : undefined,
  };
}
export async function POST(request: Request) {
  try {
    ready ||= setup();
    return await handle(request, await ready);
  } catch (e) {
    ready = undefined;
    console.error(e instanceof Error ? e.message : "Setup failed");
    return Response.json(
      { error: "Accounts are unavailable right now. Guest mode still works." },
      { status: 503 },
    );
  }
}
