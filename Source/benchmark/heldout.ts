// First unseen set. It scored 62 of 72 with 15 of 18 traps avoided, then its
// mistakes guided the rule changes of 28 December 2026. It now only catches
// breakage. The unseen set is fresh.ts.
import { analyze } from "../src/analyze.js";
/** yes: words the client asks for. no: words that must not be Confirmed. */
export type Held = { text: string; yes?: string[]; no?: string[] };
export const heldout: Held[] = [
  {
    text: "Hello, we are opening a pet clinic and need a website with online booking. We can pay up to 45k. Please finish by 18 February.",
    yes: ["website", "online booking", "45k", "18 February"],
  },
  {
    text: "My cousin has an app for his salon and it looks great. I just want a simple landing page.",
    yes: ["landing page"],
    no: ["app"],
  },
  {
    text: "Bhai ek poster chahiye college fest ke liye, 2k budget hai.",
    yes: ["poster", "2k"],
  },
  {
    text: "We already pay 1.5 lakh a year for marketing. Now we want a brochure.",
    yes: ["brochure"],
    no: ["1.5 lakh"],
  },
  {
    text: "Need an online store for handmade soaps. Customers should be able to pay by UPI and track orders.",
    yes: ["store", "UPI", "track orders"],
  },
  {
    text: "Please redo our logo. The website is fine, don't touch it.",
    yes: ["logo"],
    no: ["website"],
  },
  {
    text: "I run a bookshop. Want a mobile app where members can reserve books. Budget 1.2 lakh, launch by 1 July.",
    yes: ["mobile app", "reserve books", "1.2 lakh", "1 July"],
  },
  {
    text: "Our restaurant opened on 3 March 2019. We need a new menu and a website.",
    yes: ["menu", "website"],
    no: ["3 March"],
  },
  {
    text: "Hume ek website banwani hai coaching classes ke liye. Login aur payment dono chahiye. 30 hazaar tak.",
    yes: ["website", "login", "payment", "30 hazaar"],
  },
  {
    text: "Website banana hai par chatbot ki zaroorat nahi hai.",
    yes: ["website"],
    no: ["chatbot"],
  },
  {
    text: "Can you make a 90 second product video? We have 25k for it and need it in 10 days.",
    yes: ["video", "25k", "10 days"],
  },
  {
    text: "The quote from the other studio was 95k which is crazy. We want a dashboard for our warehouse team.",
    yes: ["dashboard"],
    no: ["95k"],
  },
  {
    text: "Looking for a portfolio site with a contact form and dark mode. No blog please.",
    yes: ["portfolio site", "contact form", "dark mode"],
    no: ["blog"],
  },
  {
    text: "We sell shoes on Shopify and it works well. We only need a newsletter design.",
    yes: ["newsletter"],
    no: ["Shopify"],
  },
  {
    text: "Pls design business cards and a flyer for my dental clinic, total 6000 rupees, before 22 Jan.",
    yes: ["business cards", "flyer", "6000 rupees", "22 Jan"],
  },
  {
    text: "My wife suggested reviews on the page but I'd rather keep it to the menu and a map.",
    yes: ["menu", "map"],
    no: ["reviews"],
  },
  {
    text: "Ek app banao jisme customers order kar sake. Delivery tracking abhi nahi.",
    yes: ["app"],
    no: ["tracking"],
  },
  {
    text: "We have around 40k students and need a portal with login and notifications.",
    yes: ["portal", "login", "notifications"],
    no: ["40k"],
  },
  {
    text: "Could you build a booking system for my yoga studio? Reminders by WhatsApp would be needed too.",
    yes: ["booking system", "reminders", "WhatsApp"],
  },
  {
    text: "Last year's website cost us 80k and never worked. This time our budget is 50k.",
    yes: ["50k"],
    no: ["80k"],
  },
  {
    text: "Send me a pitch deck for investors. Meeting is on 12 May so I need it by 9 May.",
    yes: ["pitch deck", "9 May"],
    no: ["12 May"],
  },
  {
    text: "Hamare paas logo hai. Sirf website aur contact form chahiye.",
    yes: ["website", "contact form"],
    no: ["logo"],
  },
  {
    text: "I want a wedding website with a photo gallery and RSVP form. We'll give the photos.",
    yes: ["website", "gallery", "form", "photos"],
  },
  {
    text: "The app should support Android and iOS. Payments can come in version two.",
    yes: ["app", "Android", "iOS"],
    no: ["payments"],
  },
  {
    text: "Resume banana hai, 3 din mein chahiye, 1500 rupees dunga.",
    yes: ["resume", "3 din", "1500 rupees"],
  },
  {
    text: "We're a video agency and need a website with a blog.",
    yes: ["website", "blog"],
    no: ["video"],
  },
  {
    text: "Make us an e-commerce store with search, cart and COD. Ready before 5 November.",
    yes: ["store", "search", "cart", "COD", "5 November"],
  },
  {
    text: "I was thinking of an app, then I realised a website is enough.",
    yes: ["website"],
    no: ["app"],
  },
  {
    text: "Dukaan ke liye online store chahiye. Har mahine 2 lakh ki sale hoti hai.",
    yes: ["online store"],
    no: ["2 lakh"],
  },
  {
    text: "Everything must be done within 6 weeks. We need a CMS, SEO and analytics on the site.",
    yes: ["6 weeks", "CMS", "SEO", "analytics"],
  },
];
type Slip = { text: string; what: string };
export function mark(set: Held[]) {
  const misses: Slip[] = [],
    wrong: Slip[] = [];
  let facts = 0,
    traps = 0;
  for (const { text, yes = [], no = [] } of set) {
    const sure = analyze(text)
      .filter((r) => r.status === "Confirmed" && !r.resolved)
      .map((r) => r.quote.toLowerCase());
    const has = (w: string) =>
      sure.some((q) =>
        // "app" must not count as found inside "WhatsApp".
        new RegExp(
          `(?<![\\p{L}\\d])${w.toLowerCase().replace(/[.]/g, "\\.")}(?![\\p{L}\\d])`,
          "u",
        ).test(q),
      );
    for (const what of yes) {
      facts++;
      if (!has(what)) misses.push({ text, what });
    }
    for (const what of no) {
      traps++;
      if (has(what)) wrong.push({ text, what });
    }
  }
  return {
    facts,
    traps,
    found: facts - misses.length,
    held: traps - wrong.length,
    misses,
    wrong,
  };
}
