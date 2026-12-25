// Labelled client messages for measuring the rules in ../src/analyze.ts.
// These were WRITTEN for this project (with AI help). They are not real client
// messages, so the score is a regression signal, not proof of field accuracy.
//
// d/f: phrases that should be Confirmed deliverables / features
// b:   agreed budget in plain units (null = none stated)
// t:   text of the agreed date or duration (null = none, or only a vague one)
// x:   phrases that must NOT be Confirmed (excluded, tentative or past)
export type Case = {
  text: string;
  d?: string[];
  f?: string[];
  b: number | null;
  t: string | null;
  x?: string[];
};
export const english: Case[] = [
  {
    text: "I run a gym in Pune. Need an app where members can book classes and pay monthly. Budget around 50k. Launch before 15 Feb.",
    d: ["app"],
    f: ["book classes"],
    b: 50000,
    t: "15 Feb",
  },
  {
    text: "We need an e-commerce store for handmade candles. Budget is 2 lakh. Must support UPI and COD.",
    d: ["e-commerce store"],
    f: ["UPI", "COD"],
    b: 200000,
    t: null,
  },
  {
    text: "Our previous site had checkout and reviews but nobody used them. We want a landing page.",
    d: ["landing page"],
    b: null,
    t: null,
    x: ["checkout", "reviews"],
  },
  {
    text: "Looking for a logo and business cards. I can pay ₹8,000. Need it in 10 days.",
    d: ["logo", "business cards"],
    b: 8000,
    t: "10 days",
  },
  {
    text: "Can you redesign our dashboard? Users should filter by region and download reports. $3k max.",
    d: ["dashboard"],
    f: ["filter by region"],
    b: 3000,
    t: null,
  },
  {
    text: "Hi, dental clinic here. Patients should be able to book appointments and get reminders. No online payments for now.",
    f: ["book appointments"],
    b: null,
    t: null,
    x: ["payments"],
  },
  {
    text: "Portfolio site with a gallery and contact form. We already have 20k followers on Instagram.",
    d: ["Portfolio site"],
    f: ["contact form"],
    b: null,
    t: null,
  },
  {
    text: "Budget: 1.5 lakh. Timeline: 6 weeks. We need a mobile app for our delivery drivers.",
    d: ["mobile app"],
    b: 150000,
    t: "6 weeks",
  },
  {
    text: "Need a wedding website by the 3rd of March. Guests can RSVP and see the map.",
    d: ["website"],
    f: ["map"],
    b: null,
    t: "3rd of March",
  },
  {
    text: "We are a school. Parents can check attendance and teachers can upload homework. Spending limit is Rs. 75,000.",
    f: ["check attendance", "upload homework"],
    b: 75000,
    t: null,
  },
  {
    text: "Make a poster for our college fest on 12 January. Around 1500 rupees.",
    d: ["poster"],
    b: 1500,
    t: "12 January",
  },
  {
    text: "Maybe a blog later, but first a simple landing page with email signup.",
    d: ["landing page"],
    b: null,
    t: null,
    x: ["blog"],
  },
  {
    text: "There's no rush, we need a website with a booking system. Budget 40000.",
    d: ["website"],
    f: ["booking system"],
    b: 40000,
    t: null,
  },
  {
    text: "Restaurant website please. Customers can reserve a table. We don't need a login.",
    d: ["Restaurant website"],
    f: ["reserve a table"],
    b: null,
    t: null,
    x: ["login"],
  },
  { text: "Budget is $800. Sorry, budget is $1200.", b: null, t: null },
  {
    text: "Budget is 2 lakh, i.e. ₹200,000 all in. Shopify store with product filters.",
    d: ["store"],
    f: ["product filters"],
    b: 200000,
    t: null,
  },
  {
    text: "We want a 2 minute promo video, delivered within three weeks, for 20-30k.",
    d: ["video"],
    b: 20000,
    t: "three weeks",
  },
  {
    text: "Our app has 5 lakh users. We want an admin panel to manage them.",
    f: ["admin panel"],
    b: null,
    t: null,
  },
  {
    text: "I need someone to fix things and make it look better.",
    b: null,
    t: null,
  },
  {
    text: "Newsletter design and a brand kit. Two weeks. Can do 12k.",
    d: ["brand kit"],
    b: 12000,
    t: "Two weeks",
  },
  {
    text: "The old app had chat support. Drop it. We just want order tracking and invoices.",
    f: ["order tracking", "invoices"],
    b: null,
    t: null,
    x: ["chat support"],
  },
  {
    text: "Website for my bakery. I started 3 months ago and have 200 customers.",
    d: ["Website"],
    b: null,
    t: null,
  },
  {
    text: "Real estate portal: buyers can shortlist homes, sellers can post listings. Go live on 2027-04-10.",
    f: ["shortlist homes", "post listings"],
    b: null,
    t: "2027-04-10",
  },
  {
    text: "Please add dark mode and multi-language support to the web app. Upto 60 thousand.",
    d: ["web app"],
    f: ["dark mode", "multi-language"],
    b: 60000,
    t: null,
  },
];
export const hinglish: Case[] = [
  {
    text: "Bhai ek website chahiye apni dukaan ke liye, 15 din mein, budget 20 hazaar",
    d: ["website"],
    b: 20000,
    t: "15 din",
  },
  {
    text: "Mujhe ek app banwana hai jisme customers online order kar sake. Budget 1 lakh hai.",
    d: ["app"],
    f: ["online order"],
    b: 100000,
    t: null,
  },
  {
    text: "Logo chahiye jaldi, 3000 rupaye de sakta hu",
    d: ["Logo"],
    b: 3000,
    t: null,
  },
  {
    text: "Coaching ke liye website, students fees online pay kar sake. Chatbot nahi chahiye.",
    d: ["website"],
    f: ["pay kar sake"],
    b: null,
    t: null,
    x: ["Chatbot"],
  },
  {
    text: "Photos hum denge. Landing page 2 hafte me chahiye, budget 15k tak",
    d: ["Landing page"],
    b: 15000,
    t: "2 hafte",
  },
  {
    text: "Restaurant ka menu aur online ordering chahiye. WhatsApp bhi. Agle mahine tak.",
    f: ["menu", "online ordering", "WhatsApp"],
    b: null,
    t: null,
  },
  {
    text: "Shayad login bhi lagega, abhi sirf portfolio banao. 8 hazar.",
    d: ["portfolio"],
    b: 8000,
    t: null,
    x: ["login"],
  },
  {
    text: "Purani website mein booking thi, ab nahi chahiye. Naya blog banana hai.",
    d: ["blog"],
    b: null,
    t: null,
    x: ["booking"],
  },
  {
    text: "Ek poster aur flyer, 5 din me, 2 hajar rupaye",
    d: ["poster", "flyer"],
    b: 2000,
    t: "5 din",
  },
  {
    text: "मुझे अपनी दुकान के लिए वेबसाइट चाहिए, बजट 20 हजार, 15 दिन में",
    d: ["वेबसाइट"],
    b: 20000,
    t: "15 दिन",
  },
];
