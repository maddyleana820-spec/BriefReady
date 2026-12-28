/** Reads the client's own words out of a Gmail API message. */
export type Part = {
  mimeType?: string;
  filename?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: Part[];
};
export const header = (p: Part | undefined, name: string) =>
  p?.headers?.find((h) => h.name.toLowerCase() === name)?.value || "";
const decode = (data: string) =>
  new TextDecoder().decode(
    Uint8Array.from(atob(data.replace(/-/g, "+").replace(/_/g, "/")), (c) =>
      c.codePointAt(0)!,
    ),
  );
function pick(p: Part, type: string): string {
  if (p.mimeType === type && !p.filename && p.body?.data)
    return decode(p.body.data);
  for (const x of p.parts || []) {
    const found = pick(x, type);
    if (found) return found;
  }
  return "";
}
/** The document is only parsed, never shown, so nothing in it runs or loads. */
export function plain(html: string) {
  const doc = new DOMParser().parseFromString(
    html.replace(/<br\s*\/?>|<\/(?:p|div|tr|li|h\d)>/gi, "$&\n"),
    "text/html",
  );
  doc
    .querySelectorAll("style,script,title,blockquote,.gmail_quote")
    .forEach((x) => x.remove());
  return doc.body.textContent || "";
}
/** Drops older messages quoted under a reply, and the signature. */
export function fresh(text: string) {
  const lines = text
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ")
    .split("\n");
  const end = lines.findIndex(
    (l, i) =>
      /^-- ?$/.test(l) ||
      /^-{2,} ?(?:original|forwarded) message/i.test(l.trim()) ||
      // Gmail often wraps this line in two.
      /^On .{6,200} wrote:$/.test(
        (l.trim() + " " + (lines[i + 1] || "").trim()).trim(),
      ) ||
      /^On .{6,200} wrote:$/.test(l.trim()),
  );
  // A forwarded email has nothing above the line, so keep all of it.
  const own = lines.slice(0, end < 0 ? undefined : end).join("\n");
  return (own.trim() ? own : text)
    .split("\n")
    .filter((l) => !/^\s*>/.test(l))
    .map((l) => l.trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
export const bodyOf = (p: Part) =>
  fresh(pick(p, "text/plain") || plain(pick(p, "text/html")));
