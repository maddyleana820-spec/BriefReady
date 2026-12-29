import { PDFDocument, StandardFonts, rgb, type PDFPage } from "pdf-lib";
import { nice, taxRows, type Invoice, type Party } from "./business";
import { rupees } from "./quote";

/** One A4 invoice, in the same ink and copper as the brief. */
export async function invoicePdf(v: Invoice) {
  const doc = await PDFDocument.create();
  const normal = await doc.embedFont(StandardFonts.Helvetica),
    bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.07, 0.07, 0.07),
    copper = rgb(0.56, 0.29, 0.12),
    muted = rgb(0.4, 0.39, 0.37),
    rule = rgb(0.85, 0.84, 0.82);
  const name = v.gst ? "Tax invoice" : "Invoice";
  doc.setTitle(`${name} ${v.no}`);
  doc.setCreator("BriefReady");
  const canvas = document.createElement("canvas"),
    ctx = canvas.getContext("2d")!;
  const letters = new Intl.Segmenter();
  let page: PDFPage = doc.addPage([595, 842]);
  type Look = {
    size?: number;
    heavy?: boolean;
    color?: typeof ink;
    max?: number;
    right?: boolean;
  };
  // The built-in PDF font has no rupee sign.
  const money = (n: number) => rupees(n).replace("₹", "Rs. ");
  const measure = (s: string, size: number, heavy: boolean) => {
    try {
      return (heavy ? bold : normal).widthOfTextAtSize(s, size);
    } catch {
      ctx.font = (heavy ? "bold " : "") + size + "px Arial";
      return ctx.measureText(s).width;
    }
  };
  function wrap(value: string, size: number, heavy: boolean, max: number) {
    const out: string[] = [];
    for (const para of value.replace(/₹/g, "Rs. ").split(/\r?\n/)) {
      let part = "";
      for (const word of para.split(/\s+/)) {
        const next = part ? part + " " + word : word;
        if (measure(next, size, heavy) <= max) {
          part = next;
          continue;
        }
        if (part) out.push(part);
        part = "";
        for (const { segment } of letters.segment(word)) {
          if (measure(part + segment, size, heavy) > max) {
            out.push(part);
            part = "";
          }
          part += segment;
        }
      }
      out.push(part);
    }
    return out;
  }
  const lines = (s: string, look: Look = {}) =>
    wrap(s, look.size || 10.5, !!look.heavy, look.max || 495);
  /** Draws wrapped text from the top at y, and returns the next free y. */
  async function put(value: string, x: number, y: number, look: Look = {}) {
    const { size = 10.5, heavy = false, color = ink, right } = look;
    const font = heavy ? bold : normal,
      step = size * 1.42;
    for (const s of lines(value, look)) {
      const left = right ? x - measure(s, size, heavy) : x;
      try {
        font.encodeText(s);
        page.drawText(s, { x: left, y: y - size, size, font, color });
      } catch {
        // Hindi and other scripts are drawn with the device's own fonts.
        const width = Math.ceil(measure(s, size, heavy)) + 4;
        canvas.width = width * 3;
        canvas.height = Math.ceil(step * 3);
        ctx.scale(3, 3);
        ctx.fillStyle = `rgb(${[color.red, color.green, color.blue].map((c) => Math.round(c * 255)).join()})`;
        ctx.font = (heavy ? "bold " : "") + size + "px Arial";
        ctx.fillText(s, 0, size * 1.08);
        const image = await doc.embedPng(canvas.toDataURL());
        page.drawImage(image, { x: left, y: y - step, width, height: step });
      }
      y -= step;
    }
    return y;
  }
  const line = (y: number) =>
    page.drawLine({
      start: { x: 50, y },
      end: { x: 545, y },
      thickness: 1,
      color: rule,
    });
  async function party(title: string, who: Party, x: number, top: number) {
    let y = await put(title, x, top, { size: 9.5, color: muted });
    y = await put(who.name, x, y - 2, { size: 12.5, heavy: true, max: 230 });
    if (who.address.trim())
      y = await put(who.address.trim(), x, y - 1, { max: 230 });
    if (who.gstin) y = await put("GSTIN " + who.gstin, x, y - 1, { max: 230 });
    return y;
  }

  await put(name, 50, 796, { size: 27, heavy: true });
  await put(v.no, 545, 794, { size: 13, heavy: true, right: true });
  await put("Date " + nice(v.day), 545, 774, { right: true, color: muted });
  if (v.due)
    await put("Pay by " + nice(v.due), 545, 758, {
      right: true,
      color: copper,
      heavy: true,
    });
  line(734);
  let y = Math.min(
    await party("From", v.from, 50, 718),
    await party("Bill to", v.to, 310, 718),
  );
  y = await put("For " + v.title, 50, y - 16, { size: 11.5, heavy: true });
  const facts = [
    v.sac && "SAC " + v.sac,
    v.gst && v.state && "Place of supply: " + v.state,
  ].filter(Boolean);
  if (facts.length) y = await put(facts.join(", "), 50, y, { color: muted });
  y -= 12;
  await put("Work", 50, y, { size: 9.5, color: muted });
  await put("Amount", 545, y, { size: 9.5, color: muted, right: true });
  y -= 19;
  line(y);
  for (const x of v.lines) {
    const tall = lines(x.text, { max: 360 }).length * 15 + 16;
    if (y - tall < 60) {
      page = doc.addPage([595, 842]);
      y = 790;
      line(y);
    }
    await put(money(x.amount), 545, y - 8, { right: true });
    y = (await put(x.text, 50, y - 8, { max: 360 })) - 6;
    line(y);
  }
  if (y < 230) {
    page = doc.addPage([595, 842]);
    y = 790;
  }
  y -= 12;
  if (v.gst) {
    const net = v.lines.reduce((n, x) => n + Math.round(x.amount * 100), 0);
    for (const [k, n] of [["Before tax", net / 100], ...taxRows(v)] as [
      string,
      number,
    ][]) {
      await put(k, 330, y, { color: muted });
      y = await put(money(n), 545, y, { right: true });
      y -= 3;
    }
    y -= 5;
  }
  await put("Total", 330, y, { size: 15, heavy: true });
  y = await put(money(v.total), 545, y, { size: 15, heavy: true, right: true });
  y -= 22;
  if (v.upi) y = await put("Pay by UPI: " + v.upi, 50, y, { heavy: true });
  if (v.gst)
    y = await put("Tax payable on reverse charge: No", 50, y - 2, {
      color: muted,
    });
  await put("For " + v.from.name, 545, y - 14, { right: true, max: 260 });
  await put("Authorised signatory", 545, y - 66, {
    right: true,
    color: muted,
    size: 9.5,
  });
  return doc.save();
}
export async function downloadInvoice(v: Invoice) {
  const bytes = await invoicePdf(v);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
  );
  a.download = v.no.replace(/\//g, "-") + ".pdf";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 15000);
}
