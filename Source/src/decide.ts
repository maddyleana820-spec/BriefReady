// A client's clear yes or no about something already raised. Anything less
// plain, such as "maybe", "not yet" or a question, stays open for a person.
const the = "(?:(?:a|an|the|any|that|this|your) )?";
const end =
  "(?: (?:please|pls|now|for now|right now|any ?more|at all|thanks|thank you|bhai|ji|part))*";
const lead =
  "(?:(?:no|nope|nah|nahi|nahin|actually|sorry|please|pls|ok|okay|and|also|so|we decided|हाँ|नहीं) (?:, )?)*";
const need = "(?:need|want|require)";
const no = [
  `${lead}no (?:need (?:for|of) )?${the}§(?: (?:needed|required|wanted|necessary))?${end}`,
  `${lead}(?:(?:we|i) )?(?:do not|don't|dont|won't|will not|no longer) (?:really |actually )?${need} ${the}§${end}`,
  `${lead}(?:(?:we|i|you) (?:can )?|let's |lets )?(?:skip|drop|remove|cancel|exclude|leave out|forget) ${the}§(?: out)?${end}`,
  `${lead}(?:leave|take) ${the}§ out${end}`,
  `${lead}${the}§ (?:is |are )?(?:not|isn't|aren't) (?:needed|required|wanted|necessary)${end}`,
  `${lead}${the}§ (?:abhi )?(?:nahi|nahin|nhi|mat|नहीं) (?:chahiye|chaiye|chahie|chahiya|rakhna|karna|dalna|banana|चाहिए)${end}`,
  `${lead}§ (?:hata do|hatao)${end}`,
].map((x) => new RegExp(`^(?:${x})$`, "u"));
const agree =
  "(?:yes|yeah|yep|yup|sure|ok|okay|definitely|haan|han|ha|ji haan|ji|please|pls|हाँ|हां|actually|also|and)";
const yes = [
  `(?:${agree} (?:, )?)+(?:to )?${the}§(?: (?:too|also|as well|is needed|is required|is in|in))?${end}`,
  `(?:${agree} (?:, )?)*(?:(?:we|i) (?:do |also |really |definitely )*(?:need|want)|let's (?:include|add|keep)|include|add|keep|go ahead with) ${the}§(?: (?:too|also|as well|in|to the scope))?${end}`,
  `(?:${agree} (?:, )?)*§ (?:(?:haan|bhi|zaroor|zarur) )*(?:chahiye|chaiye|chahie|add karo|add kar do|rakho|rakhna hai|daal do|bana do|चाहिए)${end}`,
].map((x) => new RegExp(`^(?:${x})$`, "u"));

/** What the client decided about the words at a to b, or "" when it is not clear. */
export function decide(raw: string, a: number, b: number): "yes" | "no" | "" {
  const stop = /[.!?\n;।]|, ?(?=(?:but|lekin|par)\b)|\b(?:but|lekin)\b/gi;
  let s = 0;
  for (const m of raw.slice(0, a).matchAll(stop)) s = m.index + m[0].length;
  const x = raw.slice(b).search(new RegExp(stop.source, "i")),
    e = x < 0 ? raw.length : b + x;
  if (raw[e] === "?") return "";
  const said = (raw.slice(s, a) + " § " + raw.slice(b, e))
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/["“”()*]/g, " ")
    .replace(/,/g, " , ")
    .replace(/\s+/g, " ")
    .replace(/[\s,]+$/, "")
    .trim();
  return no.some((re) => re.test(said))
    ? "no"
    : yes.some((re) => re.test(said))
      ? "yes"
      : "";
}
/** The words a yes-or-no question about the work is asking about. */
export const asked = (question: string) =>
  question
    .match(
      /^(?:Could you confirm whether “(.+)” is in scope for launch|Is “(.+)” part of this project|Should we include “(.+)” in the final scope)\?$/,
    )
    ?.slice(1)
    .find(Boolean) || "";
/** A bare yes or no, as clients often answer. */
export const bare = (answer: string): "yes" | "no" | "" => {
  const a = answer
    .toLowerCase()
    .replace(/[\s.!,]+/g, " ")
    .trim();
  if (
    /^(?:yes|yeah|yep|yup|y|sure|definitely|of course|haan|han|haan ji|ji haan|ji|zaroor|हाँ|हां|जी)(?: (?:please|pls|include it|add it|we need it|we want it|chahiye))?$/u.test(
      a,
    )
  )
    return "yes";
  if (
    /^(?:no|nope|nah|n|nahi|nahin|nhi|not needed|not required|नहीं|no need)(?: (?:thanks|thank you|please|need|not needed|we don't need it|we don’t need it|chahiye|चाहिए))?$/u.test(
      a,
    )
  )
    return "no";
  return "";
};
