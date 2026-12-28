import { useState, useRef, useEffect } from "react";
import { Stationery } from "./Stationery";
import { QRCodeSVG } from "qrcode.react";
import { ShieldCheck, UserRound, X, LogOut } from "lucide-react";
import type { Review } from "./model";
export type Session = {
  name?: string;
  expires?: number;
  review?: Review;
  rev?: number;
};
export const local =
  location.hostname === "127.0.0.1" &&
  location.protocol === "http:" &&
  ["43871", "43872"].includes(location.port);
/** The deployed site has accounts at /api. A page opened from disk does not. */
export const hosted = !local && location.protocol.startsWith("http");
const flag = "briefready.signedIn";
const remember = (on: boolean) => {
  try {
    if (on) localStorage.setItem(flag, "1");
    else localStorage.removeItem(flag);
  } catch {}
};
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}
type Result = Session & {
  secret?: string;
  uri?: string;
  ticket?: string;
  codes?: string[];
};
export async function api<T = Result>(
  path: string,
  body: unknown = {},
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    // A stuck live update must not hold back the next one.
    signal: /^share-(read|live)$/.test(path)
      ? AbortSignal.timeout(6000)
      : undefined,
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    if (response.status === 401 && ["save", "pull"].includes(path))
      location.reload();
    throw new ApiError(
      result?.error || "Accounts are unavailable here. Guest mode still works.",
      response.status,
    );
  }
  return result;
}
export async function current(): Promise<Session> {
  if (local) return api("session");
  let known = false;
  try {
    known = localStorage.getItem(flag) === "1";
  } catch {}
  if (!hosted || !known) return {};
  const session = await api("session");
  if (!session.name) remember(false);
  return session;
}
export function Account({
  session,
  flush,
  adopt,
}: {
  adopt: () => void;
  session: Session;
  flush: () => Promise<void>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [page, show] = useState("Sign in"),
    [msg, error] = useState(""),
    [busy, wait] = useState(false);
  const [setup, data] = useState<Result>({});
  const [name, user] = useState(""),
    [password, pass] = useState(""),
    [code, otp] = useState("");
  const login = page === "Sign in",
    register = page === "Create account",
    enroll = page === "Set up 2FA",
    recover = page === "Recovery codes";
  function reset() {
    pass("");
    otp("");
    data({});
    error("");
    user("");
  }
  function close() {
    if (busy) return;
    dialog.current?.close();
    reset();
    if (recover) location.reload();
  }
  useEffect(() => {
    if (!session.expires) return;
    const t = setTimeout(
      () => location.reload(),
      Math.max(0, session.expires - Date.now()),
    );
    const check = () => {
      if (!document.hidden && Date.now() > session.expires!) location.reload();
    };
    document.addEventListener("visibilitychange", check);
    return () => {
      clearTimeout(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [session.expires]);
  async function submit() {
    if (busy) return;
    error("");
    wait(true);
    try {
      if (session.name) {
        await flush();
        await api("logout");
        remember(false);
        location.reload();
        return;
      }
      if (register) {
        const info = await api("register", { name, password });
        pass("");
        data(info);
        show("Set up 2FA");
      } else if (enroll) {
        const info = await api("verify", { ticket: setup.ticket, code });
        otp("");
        remember(true);
        data(info);
        show("Recovery codes");
      } else {
        await api("login", { name, password, code });
        remember(true);
        location.reload();
      }
    } catch (e) {
      error(e instanceof Error ? e.message : "Try again.");
    } finally {
      wait(false);
    }
  }
  const title = session.name ? "Account" : "Sign in";
  return (
    <>
      <button
        className="account-btn"
        title={title}
        aria-label={title}
        onClick={() => {
          reset();
          show(title);
          dialog.current?.showModal();
        }}
      >
        {session.name ? <ShieldCheck /> : <UserRound />}
        <span>{session.name || "Sign in"}</span>
      </button>
      <dialog
        ref={dialog}
        className="account-box"
        aria-label="Account"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
      >
        <div className="row">
          <h2 key={page}>
            <Stationery screen="Account" />
            {page}
          </h2>
          <button disabled={busy} aria-label="Close account" onClick={close}>
            <X />
          </button>
        </div>
        {!local && !hosted ? (
          <>
            <p>
              Accounts and two-factor authentication run on the local BriefReady
              server. This standalone file is for guest reviews.
            </p>
            <p>
              Run <strong>Start BriefReady.cmd</strong> in the accounts folder,
              then open the local workspace below. Guest reviews stay in this
              browser.
            </p>
            <a className="btn blue" href="http://127.0.0.1:43871/">
              Open local workspace
            </a>
          </>
        ) : recover ? (
          <>
            <p>
              Account created. Save these six single-use codes somewhere
              private. If you lose your authenticator, use one with your
              password. They are shown only once.
            </p>
            <div className="codes">
              {setup.codes?.map((c) => (
                <code key={c}>{c}</code>
              ))}
            </div>
            <button
              className="btn blue w-full mt-4"
              onClick={() => location.reload()}
            >
              I saved my codes
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            {session.name ? (
              <>
                <p>
                  Signed in as <strong>{session.name}</strong> · 2FA enabled
                </p>
                <p>
                  {hosted
                    ? "Your projects are encrypted and sync to every device you sign in on. This session ends at "
                    : "Your review is saved on this computer. This session ends at "}
                  {new Date(session.expires!).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                  . Signing out returns you to guest mode.
                </p>
                {hosted && (
                  <button
                    type="button"
                    className="auth-link"
                    onClick={() => {
                      adopt();
                      close();
                    }}
                  >
                    Copy this browser’s guest projects to my account
                  </button>
                )}
              </>
            ) : enroll ? (
              <>
                <p>
                  Scan this QR code in your authenticator app. Enter the
                  six-digit code to activate your account within five minutes.
                </p>
                {setup.uri && (
                  <div className="qr">
                    <QRCodeSVG value={setup.uri} size={180} marginSize={4} />
                  </div>
                )}
                <details>
                  <summary>Enter a setup key instead</summary>
                  <code>{setup.secret}</code>
                </details>
              </>
            ) : (
              <>
                <p>
                  {login
                    ? hosted
                      ? "Open your projects on any device."
                      : "Access your saved review on this computer."
                    : hosted
                      ? "Create an account with two-factor authentication. You’ll need an authenticator app. There is no password reset, so keep your password safe."
                      : "Create a local workspace with two-factor authentication. You’ll need an authenticator app. Guest reviews stay separate."}
                </p>
                <label>
                  Username
                  <input
                    required
                    autoComplete="username"
                    minLength={3}
                    maxLength={32}
                    pattern="[a-zA-Z0-9_.\-]{3,32}"
                    value={name}
                    onChange={(e) => user(e.target.value)}
                  />
                </label>
                <label>
                  Password
                  <input
                    required
                    type="password"
                    autoComplete={login ? "current-password" : "new-password"}
                    minLength={12}
                    maxLength={128}
                    placeholder={register ? "At least 12 characters" : ""}
                    value={password}
                    onChange={(e) => pass(e.target.value)}
                  />
                </label>
              </>
            )}
            {(login || enroll) && (
              <label>
                {login
                  ? "Authenticator or recovery code"
                  : "Authenticator code"}
                <input
                  required
                  autoComplete="one-time-code"
                  inputMode={enroll ? "numeric" : "text"}
                  placeholder="6-digit code"
                  maxLength={enroll ? 6 : 20}
                  value={code}
                  onChange={(e) => otp(e.target.value.trim())}
                />
              </label>
            )}
            {msg && (
              <p className="auth-error" role="alert">
                {msg}
              </p>
            )}
            <button
              disabled={busy}
              className="btn blue w-full mt-5"
              type="submit"
            >
              {session.name && <LogOut />}
              {busy
                ? "Please wait…"
                : session.name
                  ? "Sign out"
                  : enroll
                    ? "Verify and create account"
                    : register
                      ? "Continue to 2FA"
                      : "Sign in"}
            </button>
            {!session.name && (
              <button
                disabled={busy}
                type="button"
                className="auth-link"
                onClick={() => {
                  reset();
                  show(login ? "Create account" : "Sign in");
                }}
              >
                {login
                  ? "Create account"
                  : register
                    ? "Back to sign in"
                    : "Cancel setup"}
              </button>
            )}
          </form>
        )}
      </dialog>
    </>
  );
}
