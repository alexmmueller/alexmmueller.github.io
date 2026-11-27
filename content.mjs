const ME={
  name    : "Alexander Müller",
  tagline : "Product nut with conviction, curiosity and empathy",
  where   : "Leipzig, Germany",
  /* split so a plain regex-over-HTML scraper doesn't find a bare mailto: address;
     assembled at render time instead of baked into the markup as one literal string */
  mailUser: "alex.m.mueller",
  mailHost: "posteo.de",
  x       : "alexmattm",
  li      : "linkedin.com/in/alex-m-mueller",
};

/* ---- whoami ------------------------------------------------------------ */
const INTRO = `
I first dialled up in 1990 and was instantly hooked by the internet’s promise:
anyone could learn, connect, and participate. I’ve since watched platforms
concentrate power and turn users into products.

[Protocols over platforms](https://www.knightcolumbia.org/content/protocols-not-platforms-a-technological-approach-to-free-speech)
has guided my work across network analytics, security, and crypto. Today,
I’m exploring how AI can serve people without concentrating power further.

My recent work explores AI agent oversight, model evaluation, and interpretability.
You can find the experiments and open-source contributions on
[GitHub](https://github.com/alexmmueller).

_Where a lot of this comes from:_ {reading}

Résumé available on request: {contact}`;

/* ---- talks ------------------- [ title, where, year, link (optional) ] -- */
const TALKS=[
 ["Credit for the Machine Age","EthCC",2026,
  "https://www.youtube.com/watch?v=2eXDwEleTn4"],
 ["Rethinking Competition in Solver-Based Networks","Protocol Berg, Berlin",2025,
  "https://youtu.be/VkCcCdD_DQk"],
 ["Why Most Solvers Aren't Profitable","interop/acc podcast, LI.FI",2025,
  "https://lifi.substack.com/p/why-most-solvers-arent-profitable"],
 ["Building Economic Trust in Solver-Based Networks","three-part series, blog.sprinter.tech",2025,
  "https://blog.sprinter.tech/building-economic-trust-in-solver-based-networks-part-1/"]];

/* ---- hobbies ------------------------------- [ label, text ] ----------- */
const HOBBIES=[
 ["synthesizers","patching more than finishing tracks"],
 ["gravel riding","long, unpaved, deliberately unoptimized — and building my own bike computer rather than buying one"],
 ["reading","see: {reading}"]];

/* ---- books ------------------------- [ title, author, why ] ------------ */
const BOOKS={
 nonfiction:{
  "AI, agency & oversight":[
   ["Superintelligence: Paths, Dangers, Strategies","Nick Bostrom","on what happens when intelligence outpaces our ability to control it","https://books.google.com/books/about/Superintelligence.html?id=7_H8AwAAQBAJ"],
   ["If Anyone Builds It, Everyone Dies","Eliezer Yudkowsky & Nate Soares","the authors’ case that building superhuman AI before solving alignment risks human extinction","https://www.hachettebookgroup.com/titles/eliezer-yudkowsky/if-anyone-builds-it-everyone-dies/9780316595643/"]],
  "on governance":[
   ["Governing the Commons","Elinor Ostrom","the field data answer to the tragedy of the commons: people do govern shared resources well, given the right rules"],
   ["Governable Spaces","Nathan Schneider","online platforms ended up feudal by default. What democratic design would look like instead"],
   ["Plurality","Audrey Tang & E. Glen Weyl","technology for collaborating across difference — written in the open, the way it argues for"]],
  "internet utopia & dystopia":[
   ["Platform Capitalism","Nick Srnicek","why the platform shape keeps winning. Short, clear-eyed"],
   ["Platform Socialism","James Muldoon","what the alternative would actually have to look like"],
   ["Digitale Solidarität","Blankertz & Engeler","on aligning technology with people rather than capital"]],
  "working in public":[
   ["Working in Public","Nadia Eghbal","most open source is held up by a handful of maintainers, not a community. The economics of that"],
   ["The Cathedral & the Bazaar","Eric S. Raymond","the original argument for building in the open"],
   ["Peer to Peer: The Commons Manifesto","Bauwens, Kostakis & Pazaitis","peer production as an economic model, not a hobby"]],
  "digital history":[
   ["The Dream Machine","M. Mitchell Waldrop","Licklider and the people who thought computers were for augmenting us"],
   ["How the Internet Happened","Brian McCullough","Netscape to the iPhone, by someone who was paying attention throughout"],
   ["Crypto Anarchy, Cyberstates and Pirate Utopias","Peter Ludlow (ed.)","the arguments from before any of this was settled"]]},
 fiction:[
  ["Walkaway","Cory Doctorow","what people build once they stop asking permission"],
  ["Infinite Jest","David Foster Wallace","a thousand pages on entertainment engineered to be impossible to stop. Written before the feed existed"],
  ["Gravity's Rainbow","Thomas Pynchon","paranoia as a research method. The system turns out to be one machine"],
  ["The Dispossessed","Ursula K. Le Guin","two economies, neither of them clean"]]};

/* ---- consulting --------------------------------------------------------- */
const CONSULTING_INTRO = `
Fractional product leadership for frontier technology and security projects.

Available for advisory, fractional and project-based engagements — Berlin/remote, EU hours.`;

const CONSULTING_HELP=[
 "0→1 product strategy — from \"we built something\" to a wedge, pricing and a GTM motion",
 "Fractional/interim technical product leadership — product strategy gaps at Seed/Series A/B companies",
 "Fundraise narrative & data room — supported **$5M** seed + **$18M** Series A",
 "GTM for hard-to-sell technical products — OEM/B2B, protocol/standards-driven, security & infra",
];

const CONSULTING_BUILT=["Sprinter","ChainSafe Systems","Rhebo (acquired)","Ipoque – A R&S Company"];

export { ME, INTRO, TALKS, HOBBIES, BOOKS, CONSULTING_INTRO, CONSULTING_HELP, CONSULTING_BUILT };
