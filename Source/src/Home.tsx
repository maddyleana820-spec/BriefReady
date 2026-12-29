import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Plus, Search, Settings2 } from "lucide-react";
import { samples, shown, statuses, type Status } from "./analyze";
import { hosted } from "./Account";
import { build, type Review } from "./model";
import { nameOf, score, type Book } from "./projects";
import { Toolkit } from "./BusinessTools";
import { Watermark } from "./Watermark";
import { createShelf, type Item } from "./shelf";

const site = "https://briefready-vercel-ten.vercel.app/";
const isStill = () =>
  document.documentElement.hasAttribute("data-still") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;
const live = (r: Review) => r.rows.filter((x) => !x.resolved);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const day = (t: number) =>
  new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

type Card = Item & { text: string; note: string };

/** Scrolls to the business tools and moves focus there. */
export function toToolkit() {
  const el = document.getElementById("toolkit");
  el?.scrollIntoView({ behavior: isStill() ? "instant" : "smooth" });
  el?.querySelector("button")?.focus({ preventScroll: true });
}
/** Opens the demo of both sides. The offline copy uses the live site's. */
export function tryIt() {
  if (hosted) location.hash = "demo";
  else window.open(site + "#demo", "_blank", "noopener");
}
/** All projects at once: a 3D shelf to flick through, then a plain list. */
export function Home({
  book,
  enter,
  trySample,
  open,
}: {
  book: Book;
  enter: (id: string) => void;
  trySample: (r: Review) => void;
  open: (screen: string) => void;
}) {
  const projects = useMemo(
    () =>
      book.projects
        .filter((p) => p.review.messages.length)
        .sort((a, b) => b.time - a.time),
    [book],
  );
  const cards = useMemo<Card[]>(() => {
    const own = projects.map((p): Card => {
      const s = score(p.review);
      return {
        id: p.id,
        kind: "project",
        name: nameOf(p.review),
        mark: s.value + "%",
        files: live(p.review).map((r) => r.status),
        text: p.review.messages.join(" "),
        note: `${p.approval ? "Approved" : "Draft"}, ${s.done} of ${s.total} details confirmed`,
      };
    });
    // Samples only fill an otherwise empty shelf, and are not saved until opened.
    const used = new Set(projects.map((p) => p.review.messages[0]));
    const extra = Object.entries(samples)
      .filter(([, text]) => !used.has(text))
      .slice(0, Math.max(0, 5 - own.length))
      .map(([name, text]): Card => ({
        id: "sample:" + name,
        kind: "sample",
        name,
        mark: "Sample",
        files: live(build([text])).map((r) => r.status),
        text,
        note: "A sample to try. Opening it adds it to your projects.",
      }));
    return [
      {
        id: "new",
        kind: "new",
        name: "New request",
        mark: "",
        files: ["Missing", "Missing", "Missing"],
        text: "",
        note: "Paste a client’s message to start another stack.",
      },
      ...own,
      ...extra,
    ];
  }, [projects]);
  const [front, bring] = useState(() =>
    Math.max(
      1, // "New request" waits to the left of the first project.
      cards.findIndex((c) => c.id === book.active),
    ),
  );
  const now = Math.min(front, cards.length - 1),
    card = cards[now];
  const host = useRef<HTMLDivElement>(null),
    shelf = useRef<ReturnType<typeof createShelf>>();
  const [flat, fall] = useState(false),
    [ready, begin] = useState(false),
    [dark, shade] = useState(() =>
      document.documentElement.classList.contains("dark"),
    ),
    [search, find] = useState("");
  function choose(c: Card) {
    if (c.kind === "new") return open("New review");
    const go = () =>
      c.kind === "project"
        ? enter(c.id)
        : trySample(build([samples[c.name as keyof typeof samples]]));
    if (shelf.current) shelf.current.enter(go);
    else go();
  }
  const pick = useRef<(i: number) => void>(() => {});
  pick.current = (i) => cards[i] && choose(cards[i]);
  useEffect(() => {
    if (flat) return;
    let alive = true;
    const start = setTimeout(async () => {
      await document.fonts?.load("600 66px Onest").catch(() => {});
      if (!alive || !host.current) return;
      try {
        shelf.current = createShelf(host.current, {
          focus: bring,
          open: (i) => pick.current(i),
          lost: () => fall(true),
        });
        begin(true);
      } catch {
        fall(true); // No WebGL here: the caption, arrows and list still work.
      }
    }, 60);
    const theme = new MutationObserver(() =>
      shade(document.documentElement.classList.contains("dark")),
    );
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => {
      alive = false;
      clearTimeout(start);
      theme.disconnect();
      shelf.current?.dispose();
      shelf.current = undefined;
    };
  }, [flat]);
  useEffect(() => {
    shelf.current?.update(
      cards.map(({ id, kind, name, mark, files }) => ({
        id,
        kind,
        name,
        mark,
        files,
      })),
      { dark, still: isStill() },
      now,
    );
  }, [ready, cards, dark, now]);
  const every = projects.flatMap((p) => live(p.review));
  const tally = (k: Status) => every.filter((r) => r.status === k).length;
  const found = projects.filter((p) =>
    [nameOf(p.review), p.preset, ...p.review.messages]
      .join(" ")
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  const step = (by: number) => bring(now + by);
  return (
    <main className="home">
      <section
        className="hero"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft" && now > 0) step(-1);
          if (e.key === "ArrowRight" && now < cards.length - 1) step(1);
        }}
      >
        <Watermark word="PROJECTS" />
        <div className="wrap home-top">
          <h1>Turn messy client messages into a brief they sign</h1>
          <p>
            Paste a WhatsApp chat or an email. See what is confirmed, what is
            unclear and what to ask. Then get the scope and price approved on
            one private link.
          </p>
          <div className="home-actions">
            <button className="btn blue" onClick={() => open("New review")}>
              Paste a client message
            </button>
            <button className="btn" onClick={tryIt}>
              See it as the client
            </button>
            <button className="btn" onClick={toToolkit}>
              See 7 business tools
            </button>
          </div>
        </div>
        {!flat && (
          <div
            className="shelf"
            ref={host}
            role="img"
            aria-label={`Projects as stacks of files. In front: ${card.name}. The arrows below move along the shelf.`}
          />
        )}
        <div className="wrap shelf-bar">
          <button
            className="round"
            aria-label="Previous project"
            disabled={now === 0}
            onClick={() => step(-1)}
          >
            <ArrowLeft />
          </button>
          <div className="shelf-name" aria-live="polite">
            <h2 key={card.id}>{card.name}</h2>
            <p>{card.note}</p>
          </div>
          <button
            className="round"
            aria-label="Next project"
            disabled={now === cards.length - 1}
            onClick={() => step(1)}
          >
            <ArrowRight />
          </button>
          <button className="pill dark-pill" onClick={() => choose(card)}>
            {card.kind === "project"
              ? "Open project"
              : card.kind === "sample"
                ? "Try this sample"
                : "Paste a request"}
            <i>{card.kind === "new" ? <Plus /> : <ArrowRight />}</i>
          </button>
        </div>
      </section>
      <div className="wrap">
        <Toolkit open={open} />
        <section className="card totals" aria-label="Totals for all projects">
          {(
            [
              [projects.length, projects.length === 1 ? "project" : "projects"],
              [tally("Confirmed"), "details confirmed"],
              [tally("Unclear"), "still unclear"],
              [tally("Missing"), "not found yet"],
            ] as const
          ).map(([n, k]) => (
            <div key={k}>
              <strong>{n}</strong>
              <span>{k}</span>
            </div>
          ))}
        </section>
        <section className="project-list">
          <div className="list-top">
            <h2>Project list</h2>
            {projects.length > 1 && (
              <label>
                <Search />
                <input
                  aria-label="Find a project"
                  placeholder="Find by name or client words"
                  value={search}
                  onChange={(e) => find(e.target.value)}
                />
              </label>
            )}
            <button className="btn" onClick={() => open("Projects")}>
              <Settings2 />
              Manage and back up
            </button>
          </div>
          {found.map((p) => {
            const s = score(p.review),
              rows = live(p.review);
            return (
              <button
                className="project-row"
                key={p.id}
                onClick={() => enter(p.id)}
              >
                <span className="project-what">
                  <strong>{nameOf(p.review)}</strong>
                  <small>
                    {p.preset}, {p.approval ? "approved" : "draft"}, edited{" "}
                    {day(p.time)}
                  </small>
                </span>
                <span
                  className="mix"
                  role="img"
                  aria-label={statuses
                    .map(
                      (k) =>
                        rows.filter((r) => r.status === k).length +
                        " " +
                        shown(k).toLowerCase(),
                    )
                    .join(", ")}
                >
                  {statuses.map((k) => (
                    <i
                      key={k}
                      className={k}
                      style={{
                        flexGrow: rows.filter((r) => r.status === k).length,
                      }}
                    />
                  ))}
                </span>
                <b>{s.value}%</b>
                <i className="go">
                  <ArrowRight />
                </i>
              </button>
            );
          })}
          {!found.length && (
            <p className="none">
              {projects.length
                ? `Nothing matches “${search}”. Try a different word.`
                : "No projects yet. Try a sample above, or paste your first request."}
            </p>
          )}
          {!!projects.length && (
            <p className="none">
              {plural(tally("Unclear") + tally("Missing"), "detail")} to settle
              across {plural(projects.length, "project")}.
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
