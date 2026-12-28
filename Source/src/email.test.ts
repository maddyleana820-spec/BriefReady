import { expect, it } from "vitest";
import { bodyOf, fresh, header } from "./email";
const pack = (s: string) => Buffer.from(s).toString("base64url");
it("reads the plain part and keeps ₹ and Hindi", () => {
  const p = {
    mimeType: "multipart/mixed",
    headers: [{ name: "From", value: "Asha <a@x.in>" }],
    parts: [
      {
        mimeType: "text/plain",
        filename: "notes.txt",
        body: { data: pack("attachment") },
      },
      {
        mimeType: "multipart/alternative",
        parts: [
          {
            mimeType: "text/plain",
            filename: "",
            body: { data: pack("Logo chahiye, ₹8,000. धन्यवाद") },
          },
          {
            mimeType: "text/html",
            filename: "",
            body: { data: pack("<b>no</b>") },
          },
        ],
      },
    ],
  };
  expect(bodyOf(p)).toBe("Logo chahiye, ₹8,000. धन्यवाद");
  expect(header(p, "from")).toBe("Asha <a@x.in>");
});
it("keeps only the client's newest words", () => {
  const old =
    "On Mon, 21 Dec 2026 at 10:00, Me <me@x.in>\nwrote:\n> Budget?\n> 90k?";
  expect(fresh("Budget is 60k.\r\n\r\n" + old)).toBe("Budget is 60k.");
  expect(fresh("By 5 March.\n-- \nAsha\nCEO")).toBe("By 5 March.");
  expect(fresh("Need a site.\n\n\n\nOn time please.")).toBe(
    "Need a site.\n\nOn time please.",
  );
  expect(
    fresh("---------- Forwarded message ---------\nNeed a poster."),
  ).toContain("Need a poster.");
});
