// The client questions in Hinglish. Only what the client reads changes: answers
// stay tied to the English question, so the rules read them the same way.
const pairs: Record<string, string> = {
  "Could you share a reference that shows the look and feel you want?":
    "Aapko jaisa design chahiye, uska koi example bhej sakte hain?",
  "How long should the final cut be?": "Final video kitni lambi honi chahiye?",
  "How many products and variants must be ready at launch?":
    "Launch ke time kitne products aur variants ready hone chahiye?",
  "How will orders be delivered or collected?":
    "Orders deliver honge ya customer khud pickup karega?",
  "Should customers just view the menu or also order online?":
    "Customer sirf menu dekhenge ya online order bhi karenge?",
  "What aspect ratios and resolutions do you need?":
    "Video kis size aur quality mein chahiye?",
  "What budget range should we work within?":
    "Aapka budget kitne se kitne tak hai?",
  "What exact date do you want to go live?": "Kis date ko live karna hai?",
  "What exact date should we plan for?": "Kaam kis date tak chahiye?",
  "What should people be able to do with the finished product?":
    "Banne ke baad log isme kya kya kar sakein?",
  "What should we deliver at the end of this project?":
    "Project ke end mein aapko kya kya chahiye?",
  "Where should form submissions go?":
    "Form bharne par details kahan aani chahiye?",
  "Where will the brand be used and which rights need to transfer?":
    "Brand kahan use hoga, aur kaunse rights aapko chahiye?",
  "Which amount is the agreed budget?": "Final budget kaunsa hai?",
  "Which date is the final launch deadline?": "Final launch date kaunsi hai?",
  "Which devices and browsers must we support?":
    "Kaunse phone, computer aur browser par chalna chahiye?",
  "Which operating systems and versions should we support?":
    "Android, iPhone ya dono? Kaunse version tak?",
  "Which page count should we use for the quote?":
    "Quote ke liye kitne pages maane?",
  "Which pages or screens should we include?":
    "Kaunse pages ya screens chahiye?",
  "Which parts are essential for launch, and what can wait?":
    "Launch ke liye kya zaroori hai, aur kya baad mein ho sakta hai?",
  "Which provider should process payments?":
    "Payment kisse lena hai: Razorpay, PhonePe ya koi aur?",
  "Which requirement applies?": "Inme se kaunsi baat sahi hai?",
  "Which vector, print and digital file formats do you need?":
    "Files kis format mein chahiye, print ke liye aur online ke liye?",
  "Who approves the final work, and what checks must it pass?":
    "Final kaam kaun approve karega, aur kya kya check karega?",
  "Who will arrange hosting and domain access?":
    "Hosting aur domain ka intezaam kaun karega?",
  "Who will submit the app and provide publisher access?":
    "App store par app kaun daalega, aur account access kaun dega?",
  "Who will supply the final text?": "Final text kaun dega?",
  "Who will supply the text, images and brand assets?":
    "Text, photos aur logo kaun dega?",
};
const patterns: [RegExp, string][] = [
  [
    /^Could you confirm whether “(.+)” is in scope for launch\?$/,
    "“$1” launch mein chahiye ya nahi?",
  ],
  [/^Is “(.+)” part of this project\?$/, "Kya “$1” isi project ka hissa hai?"],
  [
    /^Should we include “(.+)” in the final scope\?$/,
    "Kya “$1” final kaam mein rakhna hai?",
  ],
  [/^Could you clarify “(.+)”\?$/, "“$1” ko thoda aur samjha sakte hain?"],
];
/** The question in Hinglish, or unchanged when there is no translation. */
export function hinglish(question: string) {
  if (pairs[question]) return pairs[question];
  for (const [re, to] of patterns)
    if (re.test(question)) return question.replace(re, to);
  return question;
}
