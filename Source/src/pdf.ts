import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { changes, score, nameOf, type Project } from "./projects";
import { approvedQuote, extraTotal, priced, quoteText, rupees } from "./quote";

export async function downloadBrief(p: Project, index?: number) {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  // The site's own ink, copper and stone.
  const navy = rgb(0.07, 0.07, 0.07),
    blue = rgb(0.56, 0.29, 0.12),
    muted = rgb(0.4, 0.39, 0.37),
    rule = rgb(0.85, 0.84, 0.82);
  const title = nameOf(p.review);
  doc.setTitle(title);
  doc.setCreator("BriefReady");
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const width = 495;
  const letters = new Intl.Segmenter();
  let page: PDFPage,
    y = 0;
  function newPage() {
    page = doc.addPage([595, 842]);
    y = 744;
    // The stacked mark from the site.
    for (const [i, tone] of [
      rgb(0.54, 0.27, 0.1),
      rgb(0.69, 0.37, 0.17),
      rgb(0.81, 0.5, 0.28),
    ].entries())
      page.drawSvgPath("M0 4 L10 0 L20 4 L10 8 Z", {
        x: 50,
        y: 793 + i * 4,
        color: tone,
      });
    page.drawText("BriefReady", {
      x: 78,
      y: 786,
      font: bold,
      size: 17,
      color: navy,
    });
    page.drawText(index === undefined ? "PROJECT BRIEF" : "CHANGE REPORT", {
      x: 452,
      y: 789,
      font: bold,
      size: 10,
      color: muted,
    });
    for (const pos of [768, 54])
      page.drawLine({
        start: { x: 50, y: pos },
        end: { x: 545, y: pos },
        thickness: 1,
        color: rule,
      });
    page.drawText(p.approval ? "Approval recorded" : "Draft for review", {
      x: 50,
      y: 32,
      size: 10,
      font: normal,
      color: muted,
    });
    page.drawText("Page " + doc.getPageCount(), {
      x: 495,
      y: 32,
      size: 10,
      font: normal,
      color: muted,
    });
  }
  function room(h: number) {
    if (y - h < 57) newPage();
  }
  async function text(value: string, size = 11, heavy = false, color = navy) {
    const font = heavy ? bold : normal,
      line = size * 1.43;
    const family = (heavy ? "bold " : "") + size + "px Arial";
    const measure = (s: string) => {
      try {
        return font.widthOfTextAtSize(s, size);
      } catch {
        ctx.font = family;
        return ctx.measureText(s).width;
      }
    };
    async function paint(s: string) {
      room(line);
      try {
        font.encodeText(s);
        page.drawText(s, { x: 50, y: y - size, size, font, color });
      } catch {
        // Rasterize only unsupported lines using the device's fallback fonts.
        canvas.width = width * 3;
        canvas.height = Math.ceil(line * 3);
        ctx.scale(3, 3);
        ctx.fillStyle = `rgb(${[color.red, color.green, color.blue].map((v) => Math.round(v * 255)).join()})`;
        ctx.font = family;
        ctx.fillText(s, 0, size * 1.08, width);
        const image = await doc.embedPng(canvas.toDataURL());
        page.drawImage(image, { x: 50, y: y - line, width, height: line });
      }
      y -= line;
    }
    for (const para of value.replace(/\t/g, "  ").split(/\r?\n/)) {
      let part = "";
      for (const word of para.split(/ +/)) {
        const next = part ? part + " " + word : word;
        if (measure(next) <= width) {
          part = next;
          continue;
        }
        if (part) await paint(part);
        part = "";
        // Whole characters, so Hindi vowel signs and emoji are never split.
        for (const { segment: c } of letters.segment(word)) {
          if (measure(part + c) > width) {
            await paint(part);
            part = "";
          }
          part += c;
        }
      }
      await paint(part);
    }
  }
  newPage();
  await text(title, 23, true);
  await text(
    p.preset +
      "    /    " +
      new Date().toLocaleDateString() +
      "    /    Revision " +
      (p.versions.length + 1),
    10,
    false,
    muted,
  );
  y -= 14;
  async function section(k: string) {
    room(57);
    y -= 7;
    await text(k, 12, true, blue);
    y -= 3;
  }
  if (index !== undefined) {
    const old = p.versions[index].review,
      d = changes(old, p.review);
    await text(
      "Compared with revision " +
        (index + 1) +
        "   /   Readiness " +
        score(old).value +
        "% to " +
        score(p.review).value +
        "%",
      12,
      true,
      blue,
    );
    for (const [k, items] of [
      ["Newly confirmed", d.confirmed],
      ["No longer confirmed", d.removed],
      ["No longer open", d.cleared],
      ["New open decisions", d.pending],
    ] as const) {
      if (items.length) {
        await section(k);
        for (const v of items) await text("- " + v);
      }
    }
    for (const k of d.fields) {
      await section(k);
      await text("Before: " + (old.fields[k] || "None"), 10, false, muted);
      await text("Now: " + (p.review.fields[k] || "None"));
    }
    if (!d.fields.length) await text("No changes to brief fields.");
    for (const k of ["list", "questions"] as const) {
      const lines = (a: typeof old) =>
        a[k].map((t) =>
          k === "list"
            ? (t.checked ? "[x] " : "[ ] ") + t.text
            : (t.checked ? "Selected " : "Omitted ") + "P" + t.p + " " + t.text,
        );
      const was = lines(old),
        now = lines(p.review);
      const removed = was.filter((x) => !now.includes(x)),
        added = now.filter((x) => !was.includes(x));
      if (removed.length || added.length) {
        await section(k === "list" ? "Checklist changes" : "Question changes");
        for (const v of removed) await text("Before: " + v, 10, false, muted);
        for (const v of added) await text("Now: " + v);
      }
    }
  } else {
    const summary = score(p.review);
    await text(
      "Readiness " +
        summary.value +
        "%   /   " +
        summary.done +
        " of " +
        summary.total +
        " findings confirmed",
      10,
      true,
      blue,
    );
    y -= 5;
    for (const [k, v] of Object.entries(p.review.fields)) {
      await section(k);
      await text(v.trim() || "To be confirmed");
      y -= 4;
    }
    const tasks = p.review.list.filter((t) => t.text.trim());
    if (tasks.length) {
      room(Math.min(610, 45 + tasks.length * 16));
      await section("Deliverables checklist");
      for (const t of tasks)
        await text((t.checked ? "[x] " : "[  ] ") + t.text);
    }
    const questions = p.review.questions
      .filter((q) => q.checked && q.text.trim())
      .sort((a, b) => a.p - b.p);
    if (questions.length) {
      room(Math.min(610, 45 + questions.length * 16));
      await section("Questions for the client");
      for (const q of questions) await text("P" + q.p + "   " + q.text);
    }
    // The built-in PDF font has no rupee sign.
    const plain = (v: string) => v.replaceAll("₹", "Rs. ");
    const quote = p.quote || approvedQuote(p);
    if (priced(quote)) {
      room(140);
      await section("Quote");
      await text(plain(quoteText(quote).replace(/^Quote\n\n/, "")));
    }
    if (p.extras?.length) {
      await section("Paid changes");
      for (const x of p.extras)
        await text(
          `${x.text}: ${plain(rupees(extraTotal(x)))}, ${x.decision ? (x.decision.ok ? "approved by " : "declined by ") + x.decision.name : "waiting for the client"}`,
        );
    }
    if (p.paid?.length) {
      await section("Payments received");
      for (const x of p.paid)
        await text(
          `${x.name}: ${plain(rupees(x.amount))}, marked received on ${new Date(x.at).toLocaleDateString()}`,
        );
    }
    if (p.approval) {
      room(90);
      await section("Approval record");
      await text(
        p.approval.name +
          " · " +
          p.approval.channel +
          " · Recorded " +
          new Date(p.approval.at).toLocaleString(),
      );
      await text(
        p.approval.receipt
          ? "Approved on the client's private page. Receipt: " +
              p.approval.receipt
          : "Manually recorded by the reviewer. No digital signature.",
        10,
        false,
        muted,
      );
    }
  }
  const bytes = await doc.save();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  a.download =
    "BriefReady-" +
    [...title.replace(/[^\p{L}\p{M}\p{N}_-]+/gu, "-")].slice(0, 55).join("") +
    (index === undefined ? "-v" : "-changes-v" + (index + 1) + "-to-v") +
    (p.versions.length + 1) +
    ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
