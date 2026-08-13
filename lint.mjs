// Build gate for the out-of-reach page.
//
// Two jobs. The first is the usual one: don't break the brand we're borrowing.
// The second matters more — this research investigated, believed, and then
// DISPROVED a set of claims, several of them AFTER a subagent had already
// written them down as findings. This file makes sure none of them crawl back
// on. A claim that was false on Tuesday is still false on Wednesday, and the
// only reliable way to keep it off a page is to fail the build.
//
// <samp> marks text quoted verbatim from someone else — their markup, their
// copy, their hexes. Correcting a quote would falsify it, so <samp> is exempt
// from the STYLE rules. It is NOT exempt from the killed-claims rules: we must
// never assert those, quoted or not.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const src = readFileSync(process.argv[2] ?? 'index.html', 'utf8');

const stripped = src.replace(/<script[\s\S]*?<\/script>/g, '')
                    .replace(/<style[\s\S]*?<\/style>/g, '');
const prose = stripped.replace(/<samp>[\s\S]*?<\/samp>/g, '');
const head  = src.slice(0, src.indexOf('</head>'));

// Decode entities BEFORE matching. Anything spellable two ways will eventually
// be spelled the way the linter isn't looking for.
const ENT = { amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ',
              rsquo:'’', lsquo:'‘', rdquo:'”', ldquo:'“',
              ndash:'–', mdash:'—', hellip:'…', times:'×',
              middot:'·', deg:'°', rarr:'→', minus:'−' };
const decode = (s) => s
  .replace(/&([a-zA-Z]+);/g, (m, n) => (n in ENT ? ENT[n] : m))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)));

const visible      = decode(stripped.replace(/<[^>]+>/g, ' '));
const proseDecoded = decode(prose);
const skim = decode(stripped.replace(/<details[\s\S]*?<\/details>/g, '').replace(/<[^>]+>/g, ' '));

let fail = 0;
const bad  = (m) => { console.error('FAIL  ' + m); fail = 1; };
const warn = (m) => console.error('warn  ' + m);

/* ------------------------------------------------------------------ *
 * 1. PUNCTUATION — measured, not assumed.
 *    A DOM codepoint census of finny.club's homepage returned
 *    U+2026 HORIZONTAL ELLIPSIS x5 (Survive… Secure… Aspire… Dream)
 *    and U+2019 RIGHT SINGLE QUOTE x3. Those are demonstrably theirs.
 *
 *    ⚠️ AN EARLIER DRAFT OF THIS FILE BANNED DASHES, on the strength of a
 *    homepage-only census that found none. That was wrong twice over:
 *    /reach-us renders "— or —", and their App Store listing uses U+2014
 *    seven times and U+2013 twice. This is the reference run's error #2 —
 *    claiming a punctuation rule is never broken when their own site breaks
 *    it. Dashes are therefore NOT banned. Only the ellipsis is required.
 * ------------------------------------------------------------------ */
if (!decode(stripped).includes('…'))
  bad('no ellipsis anywhere — U+2026 is verified as their signature device (Survive… Secure… Aspire… Dream); using none reads as a different brand');
for (const ch of ['“', '”']) {
  let i = -1;
  while ((i = proseDecoded.indexOf(ch, i + 1)) !== -1)
    bad(`curly double quote (${ch === '“' ? 'U+201C' : 'U+201D'}) — unverified for this brand, use ASCII: "${
      proseDecoded.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, ' ').trim()}"`);
}

/* ------------------------------------------------------------------ *
 * 2. THEIR MARK COLOUR IS THEIRS.
 *    #00A991 is 90.57% of the opaque pixels of their app icon PNG. It does
 *    not appear in their website palette at all — it is purely the mark.
 *    The page states this exclusion out loud, so a violation here also
 *    makes the page a liar about itself.
 * ------------------------------------------------------------------ */
for (const _ of prose.matchAll(/#?00A991\b/gi))
  bad('their mark teal #00A991 in prose outside <samp> — the page claims it is used nowhere; quote it in <samp> or drop it');
const css = (src.match(/<style[\s\S]*?<\/style>/g) || []).join('\n');
for (const _ of css.matchAll(/#00A991\b/gi))
  bad('their mark teal #00A991 used as one of OUR colours — pick our own accent');
for (const _ of src.matchAll(/rgb\(\s*0\s*,\s*169\s*,\s*145\s*\)/gi))
  bad('their mark teal as rgb(0,169,145) — same colour, different spelling');
for (const _ of src.matchAll(/style\s*=\s*"[^"]*#00A991/gi))
  bad('their mark teal in an inline style');

/* ------------------------------------------------------------------ *
 * 3. THE KILLED CLAIMS.
 *    Every one was investigated, believed, written down, and then
 *    disproved by a direct re-check. Three came from subagents; one came
 *    from my own first pass at the DOM.
 * ------------------------------------------------------------------ */
const KILLED = [
  [/\b(?:bare|empty|broken|blank)\s+instagram\b|instagram\.com["'\s]*(?:link)?\s*(?:is|was)\s*(?:bare|empty|broken)/i,
   'the "bare instagram.com link" claim is FALSE — a deduped link extraction truncated the query string. The real href is instagram.com/club.finny?igsh=…'],
  [/finny\.money[^.]{0,80}\b(?:duplicate|identical\s+site|second\s+site|copy\s+of)/i,
   'finny.money does NOT serve a duplicate — it redirects to finny.club and the canonical is correct'],
  [/\bduplicate\s+(?:content|site|domain)\b/i,
   'there is no duplicate-content finding on this project. finny.money redirects'],
  [/privacy-policy[^.]{0,60}\bredirects?\b|\bredirects?\b[^.]{0,40}privacy-policy/i,
   'finny.club/privacy-policy does NOT redirect — it returns HTTP 200 with its own etag'],
  [/\b(?:dead|broken|empty)\s+youtube\s+link\b|youtube\s+link[^.]{0,40}\b(?:footer|dead|broken)/i,
   'there is NO YouTube link in their footer. Enumerated every <a href> in the rendered DOM: only x.com, linkedin and instagram'],
  [/\bgoogle\s+(?:can(?:no|’)?t|cannot|is\s+unable\s+to)\s+(?:see|read|find|index)\b/i,
   'Googlebot renders JavaScript. The claim is about the MARKUP and about crawlers that do not run JS — never "Google cannot see you"'],
  [/\b(?:\$|USD\s*)?4[0-9]{2}(?:,|\.)?[0-9]*\s*(?:K|thousand)?\s*(?:angel|seed|raise|round|funding)|\braised\s+[\$₹]/i,
   'no funding figure on this page — it rests on one source that contradicts itself'],
  [/\b(?:23|11)\s+followers?\b|\bfollower\s+count\b/i,
   'follower counts are off this page on purpose — small numbers about a small company read as mockery, not diagnosis'],
  [/\bstruck[- ]off\b|\bdirectorship/i,
   'the struck-off directorships are a dossier read on a stranger and never go near this page'],
  [/\bGaneshakumar\b/i,
   'single uncorroborated mention of a person who may not work there. Never name them'],
  [/\b(?:market\s+(?:is\s+)?(?:worth|valued|size)|TAM)\b/i,
   'no market size on this page — the estimates for this category span three orders of magnitude'],
  [/\b(?:finnyai|askfinny|Eden\s+Ovadia|rohittuteja\.com)\b/i,
   'that is a DIFFERENT Finny (or a different person). Four companies share this name and one contaminated the research'],
  [/\bindexed\s+(?:pages?|urls?)\b|\bsite:\s*finny/i,
   'no indexation count anywhere — one engine challenged us, one served cookie recipes, one served a CAPTCHA. All three were discarded'],
  [/\bRegisteration\b/i,
   'do not reproduce the typo in their footer. Quoting it to make a point is a cheap shot, not a finding'],
  [/\bhoneypot\b|\b11\s+hidden\s+fields?\b/i,
   'the 11 hidden fields on /reach-us are Framer’s standard spam honeypot, not a defect and not a data-collection finding'],

  /* ---- earned by the Phase 6b adversarial review. Each of these SHIPPED in a
     draft and was caught before sending. All six were falsifiable by the
     recipient from his own phone in under a minute. ---- */
  [/\b(?:0|zero|no)\s+heading\s+tags?\b/i,
   'FALSE — /reach-us carries four <h2> in its raw HTML. The true count is zero <h1>. Say <h1>, never "heading tags"'],
  [/\b\d+(?:st|nd|rd|th)\s+of\s+\d+\b|\bnot\s+in\s+the\s+top\s+\d+\b/i,
   'no fixed rank ordinal or depth — three checks on 12 Aug returned six, seven and nine organic results, and the finny app row moved between 4th and 5th. Say "page one" / "not on page one"'],
  [/\btwo\s+other\s+companies\s+called\s+Finny\b/i,
   'the count of rival Finnys above them changed between checks. Say "other companies called Finny", never a number'],
  [/\bmillion\s+readers\b|\bmagazine\s+to\s+a\s+million\b/i,
   'HBR Ascend reached ~1M USERS and was a product, not a magazine. "Readers" inflates a number we are reciting back to the person who earned it'],
  [/\btalking\s+to\s+regulators\b|\byou\b[^.]{0,40}\bSEBI\s+contact\b/i,
   'their CO-FOUNDER is the named SEBI contact person, not them. Never tell a founder their own org chart wrongly'],
  [/\bfive\s+years\s+at\s+Harvard\b|\b(?:spent|worked)\s+\w+\s+years\s+at\s+(?:Harvard|upGrad|OYO|HealthifyMe)\b/i,
   'the page states it uses no dates because the directory dates drift. "Five years" is arithmetic on exactly those dates'],
  [/\bran\s+growth\s+at\s+upGrad\b/i,
   'their upGrad title was VP Product, not growth. Getting a CV wrong while reciting it back is the worst possible error here'],
  [/\bangel\s+round\b|\bcap(?:ital)?[- ]constrained\b/i,
   'the page says it left the funding figure off because the source contradicts itself. The EXISTENCE claim rests on that same source'],
  [/\b(?:most|many|all)\s+of\s+the\s+assistants\b|\bassistants\s+people\s+are\s+(?:starting\s+to\s+)?ask/i,
   'unsourced claim about what people ask AI assistants. It was the load-bearing sentence and it had no study behind it'],
  [/\bbest\s+writing\s+in\s+Indian\s+personal\s+finance\b|\bbest\s+\w+\s+in\s+Indian\b/i,
   'an uncheckable superlative one sentence from a list of their defects. This is the exact line the review said flips "read" into "researched-at"'],
  [/\b(?:100|hundred)\s+(?:spots?|clients?|people|users?|customers?)\b|\bfirst\s+(?:100|hundred)\b/i,
   'the "only 100 spots at launch" claim could NOT be verified from any public source — it came from one agent reading an auth-walled LinkedIn post. It is also a normal controlled beta, so presenting it as a contradiction of their mission would be both unverified AND unfair'],
  [/\binvestment\s+bankers?\b/i,
   'they are investment ADVISERS (SEBI RIAs), not investment bankers. The distinction is the entire premise of this page'],
  [/\bhypocri|\bcontradicts?\s+(?:your|their)\s+(?:own\s+)?mission|\bsays?\s+one\s+thing\b/i,
   'never frame the gated launch as hypocrisy. A controlled beta is normal and correct; the finding is that the FREE layer does not exist yet'],
  [/\bcurl\s+finny\.club\b(?!\s*\|)/i,
   'curl finny.club without -L returns HTTP 308 and a ZERO-BYTE body. The dare must be curl -sL finny.club | grep -ic fire'],
];
for (const [re, why] of KILLED) {
  const m = stripped.match(re);
  if (m) bad(`killed claim resurfaced — ${why}\n        matched: ${JSON.stringify(m[0])}`);
}

// Their stale "about 900" must always be accompanied by the figure we actually
// checked. Implemented as a proximity test on the decoded visible text — an
// earlier version used a regex lookahead bounded by [^<], which cannot cross a
// tag boundary and so fired even though 1,042 was two elements away.
{
  const i = visible.search(/only about 900/i);
  if (i !== -1) {
    const window_ = visible.slice(i, i + 1200);
    if (!/1,042/.test(window_))
      bad('their stale "about 900" appears without the checked 1,042 within 1200 characters — quoting a number we know is out of date, without saying so, is the exact failure this page argues against');
  }
}

/* ------------------------------------------------------------------ *
 * 4. NEVER PROMISE THEIR NUMBER. (hard rule 14)
 *    An unprovable forecast is the fastest way to be filed with every
 *    other agency deck. Our side is stated as capability, never outcome.
 * ------------------------------------------------------------------ */
const OUTCOME = [
  /\b(?:we(?:'|’)?ll|we\s+will|this\s+will)\s+(?:increase|boost|triple|double|grow|drive|deliver|generate)\b/i,
  /\b\d+\s*(?:x|×)\s+(?:your|more|the)\b/i,
  /\b(?:ROI|return\s+on\s+(?:ad\s+)?spend|payback\s+period|revenue\s+uplift)\b/i,
  /\bguarantee(?:d|s)?\s+(?:rankings?|results?|traffic|leads?|growth|returns?)\b/i,
  /\b(?:page\s*(?:one|1)|position\s*(?:one|1)|#1|rank\s+first)\b[^.]{0,40}\b(?:we|guarantee|will|within)\b/i,
  /\b(?:more|extra)\s+(?:sales|revenue|customers|users|downloads|signups)\b/i,
  /\bwe\s+(?:can|could)\s+get\s+you\s+to\b/i,
];
for (const re of OUTCOME) {
  const m = visible.match(re);
  if (m) bad(`promised outcome — this page states leaks and capabilities, never their number\n        matched: ${JSON.stringify(m[0].trim())}`);
}

/* ------------------------------------------------------------------ *
 * 5. CLAIMS ABOUT THEM WE CANNOT STAND UP.
 *    They are a SEBI-registered investment adviser. Every sentence near
 *    that fact is a place to overreach. We say status codes and counts,
 *    never conclusions.
 * ------------------------------------------------------------------ */
const MUST_HEDGE = [
  [/\b(?:non-?compliant|in\s+breach|violat(?:es|ing|ion)|illegal|unlawful)\b/i,
   'a legal or regulatory conclusion about them — we verified no such thing and we are not their lawyers'],
  [/\b(?:SEBI|DPDP|RBI)\b[^.]{0,80}\b(?:risk|problem|exposure|breach|fine|penalty|trouble)\b/i,
   'framing a finding as regulatory exposure. The dead privacy URL is a stale link and nothing more'],
  [/\bprivacy\s+polic(?:y|ies)\b[^.]{0,60}\b(?:risk|violation|illegal|serious|dangerous|exposes)\b/i,
   'the 404 privacy URL must be stated as two URLs and two status codes, never characterised'],
  [/\b(?:deceptive|misleading|dishonest|lying|a\s+lie|sloppy|lazy|amateur|neglect)\b/i,
   'an accusation of bad faith or incompetence. Every unusual choice is deliberate until proven otherwise'],
  [/\byour\s+(?:app|product|advice)\s+(?:is\s+)?(?:bad|broken|weak|poor)\b/i,
   'we have not opened their app. We measured a website'],
  [/\b(?:you|they)\s+(?:don(?:'|’)?t|do\s+not)\s+rank\b/i,
   'never "you do not rank" — say "not in the top N" with the real N we actually looked at'],
  [/\bposition\s*0\b/i,
   'not found in the first N results is "not in the top N", never position 0'],
];
for (const [re, why] of MUST_HEDGE) {
  const m = visible.match(re);
  if (m) bad(`unsupportable assertion — ${why}\n        matched: ${JSON.stringify(m[0].trim())}`);
}

/* ------------------------------------------------------------------ *
 * 6. THE CONCESSION AND THE GRANT MUST BE VISIBLE, NOT BURIED.
 *    This page tells a stranger their website is unreadable. It only
 *    earns that by granting what they got right, in the SKIM layer.
 * ------------------------------------------------------------------ */
if (!/SEBI-registered and fee-only/i.test(skim))
  bad('the concession is missing from the SKIM layer — it must not live inside a <details>');
if (!/I am not here to fix your product/i.test(skim))
  bad('the page never declines to sell them the thing they are good at (hard rule 7)');
// Their own sentence is the PREMISE of this page. Paraphrasing it would make the
// whole argument ours instead of theirs, which is the one thing it must not be.
if (!/India has only about 900 registered investment advisers for hundreds of millions of people/.test(decode(stripped)))
  bad('their sentence is missing or altered — it is quoted verbatim and it is the premise of the page');
if (!/1,042/.test(decode(stripped)))
  bad('the current SEBI register figure is missing — quoting their stale number without checking it is the whole failure mode this page is arguing against');
// Rank rows must carry their stamp on the page, visibly.
if (!/Google\s*·\s*India\s*·\s*desktop\s*·\s*logged out/i.test(decode(stripped)))
  bad('the rank table has no locale/device/date stamp — a rank without one is a claim, not a measurement');
// The rank table must NOT be hidden inside a <details>.
{
  const inDetails = (src.match(/<details[\s\S]*?<\/details>/g) || []).join('\n');
  if (/<table[\s>]/.test(inDetails)) bad('the rank table is inside a <details> — it is the most persuasive object we have');
}

/* ------------------------------------------------------------------ *
 * 6b. THE VOICE. This page is a letter from one person. The sender asked
 *     for it to carry no agency. Two company names and the first-person
 *     plural are the ways that leaks back in, so both fail the build.
 * ------------------------------------------------------------------ */
for (const re of [/buildspace/i, /last\s*agency/i, /lastagencyhere/i]) {
  const m = visible.match(re);
  if (m) bad(`an agency name on a page that is meant to be a personal letter — matched: ${JSON.stringify(m[0])}`);
}
{
  // "we/our/us" about the SENDER. Allowed: "we have never spoken", which is
  // about the two of them, and quotations of the target's own copy in <samp>.
  const proseOnly = decode(prose.replace(/<details class="ev"[\s\S]*?<\/details>/g, ''));
  for (const m of proseOnly.matchAll(/\b(we|our|us)\b/gi)) {
    const ctx = proseOnly.slice(Math.max(0, m.index - 60), m.index + 60).replace(/\s+/g, ' ').trim();
    if (/we have never spoken|we both|you and i/i.test(ctx)) continue;
    bad(`first-person plural in a letter from one person — use "I": …${ctx}…`);
  }
}

/* ------------------------------------------------------------------ *
 * 7. ABSOLUTE-CLAIM SWEEP. Every survivor must be about US or be
 *    verifiable from published evidence. Reported, not failed.
 * ------------------------------------------------------------------ */
let abs = 0;
for (const m of visible.matchAll(/\b(nobody|no one|none of|never|there is no|there are no|you cannot|impossible|always|every single)\b/gi)) {
  const ctx = visible.slice(Math.max(0, m.index - 70), m.index + 70).replace(/\s+/g, ' ').trim();
  warn(`absolute claim "${m[1]}": …${ctx}…`);
  abs++;
}
if (abs) warn(`${abs} absolute claim(s) — each must be about US or publicly verifiable.`);

/* ------------------------------------------------------------------ *
 * 8. STRUCTURE. The disclosure architecture is the whole point.
 * ------------------------------------------------------------------ */
const evNotes     = (src.match(/class="ev"/g) || []).length;
const assumptions = (decode(src).match(/What I(?:'|’)m assuming/gi) || []).length;
// The [i]-note floor was 5, one per section. It is now 4, and the reason is
// stated here rather than quietly edited: the threshold protects TRACEABILITY —
// that every section making a MEASURED claim shows where the measurement came
// from and what is being assumed. Two sections of this page make no measured
// claim at all (the argument, and the list of ways I might be wrong), so a note
// on each of those was ceremony, not evidence. The sender read the page twice
// and called the ceremony hard to follow, which is a real cost against zero
// benefit. What is NOT relaxed: the two sections that carry numbers each still
// carry a note, and every note must still disclose an assumption.
if (evNotes < 4)     bad(`only ${evNotes} [i] evidence notes — the two sections carrying numbers each need one`);
if (assumptions < 4) bad(`only ${assumptions} "What I'm assuming" rows — every [i] note needs one`);
// Traceability, checked by location rather than by count.
for (const id of ['said', 'asked']) {
  const sec = src.match(new RegExp(`<section id="${id}"[\\s\\S]*?</section>`));
  if (sec && !/class="ev"/.test(sec[0]))
    bad(`section #${id} carries numbers but has no [i] evidence note — this is the rule the count was standing in for`);
}
if (assumptions !== evNotes) bad(`${evNotes} evidence notes but ${assumptions} assumption rows — every note needs exactly one`);
if (!/href="https:\/\/wa\.me\//.test(src)) bad('the wa.me CTA is not a real href — it must work with JavaScript off');
if (/calendly|cal\.com|book a call|schedule a call/i.test(visible)) bad('calendar link or "book a call" — the ask is a correction call');
if (!/Not a discovery call/i.test(visible)) bad('the correction-call framing is missing');
if (!/reply to the message this arrived in/i.test(visible)) bad('no non-WhatsApp fallback for the CTA');
if (!/noindex/.test(src)) bad('missing <meta name="robots" content="noindex">');
// NB: test for og:image" exactly. An earlier version of this rule tested /og:image/,
// which is also satisfied by og:image:width — so deleting the real og:image tag while
// leaving its dimensions behind passed the gate. Found by injecting the violation.
if (!/property="og:image"\s+content="https:\/\/[^"]+\.png"/.test(src))
  bad('missing or malformed og:image — LinkedIn renders a blank grey card without it');
if (!/og:image:width"\s+content="1200"/.test(src) || !/og:image:height"\s+content="630"/.test(src))
  bad('og:image must declare 1200x630');
if (!/twitter:image/.test(src)) bad('missing twitter:image');
// This page argues that a site with no server-rendered text is a problem. It must
// not itself depend on JavaScript to show its headline, concession or offer.
if (/class="[^"]*\brv\b/.test(src) && !/<noscript>[\s\S]*?\.rv\{opacity:1/.test(src))
  bad('no <noscript> fallback — with JavaScript off the headline and offer are invisible, on a page about exactly that');
// The offer box is the one place where metaphor is forbidden — the offer must
// parse standing alone, without the argument around it.
//
// This rule originally banned /fire/ outright and it fired on our own copy,
// "A FIRE calculator, an adviser console, an internal tool." Saying out loud
// what the threshold protects, per the rule about moving your own goalposts:
// it protects a reader who reads ONLY this box. "FIRE calculator" is a literal
// product noun for a company whose app is named "know your FIRE Age" — it is
// the plainest thing we could call the deliverable, not a metaphor. The
// metaphor words are the ones that smuggle in the argument, so those stay
// banned, and bare "FIRE" stays banned outside the compound.
{
  const deal = (src.match(/<div class="deal[^"]*"[\s\S]*?<div class="terms"/) || [''])[0]
    .replace(/<!--[\s\S]*?-->/g, '');
  if (/\b(?:journey|path|independence|dream|aspire|survive)\b/i.test(deal))
    bad('their brand metaphor inside the offer box — the offer must parse without the argument');
  if (/\bFIRE\b/i.test(deal))
    bad('their category term in the offer box — the offer must parse without the argument');
}

/* ------------------------------------------------------------------ *
 * 9. NEVER NAME THE TARGET IN THE SHAREABLE SURFACE.
 *    The body names them — it is a letter to them. The head, the URL and
 *    the repo must not, because those are the parts that leak.
 * ------------------------------------------------------------------ */
if (/finny|tuteja|thinkfinny/i.test(head))
  bad('the target is named in <head> — title, og and description must not identify them');
if (/finny/i.test(src.match(/og:url"\s+content="([^"]*)"/)?.[1] ?? '')) bad('the target is named in og:url');

/* ------------------------------------------------------------------ *
 * 10. ACCESSIBILITY / BEHAVIOUR
 * ------------------------------------------------------------------ */
if (!/prefers-reduced-motion/.test(src)) bad('no prefers-reduced-motion handling');
if (/autofocus/.test(src))               bad('autofocus attribute — never on touch');
if (!/setTimeout/.test(src))             bad('no failsafe timeout — a counter that never fires must not leave a 0 where the fact is 664');

/* ------------------------------------------------------------------ *
 * 11. SIZE — gated on compressed transfer, which is what the raw
 *     number was ever standing in for.
 * ------------------------------------------------------------------ */
const raw = Buffer.byteLength(src) / 1024;
const gz  = gzipSync(Buffer.from(src), { level: 9 }).length / 1024;
if (gz > 28)  bad(`transfer is ${gz.toFixed(1)}KB gzipped — budget is 28KB`);
if (raw > 70) bad(`raw file is ${raw.toFixed(1)}KB — backstop is 70KB`);

console.log(fail
  ? '\n✗ LINT FAILED'
  : `\n✓ lint clean — ${gz.toFixed(1)}KB over the wire (${raw.toFixed(1)}KB raw), `
    + `${evNotes} evidence notes, ${assumptions} assumption rows, no killed claims, `
    + `no promised outcomes, their ellipsis kept, their mark teal untouched`);
process.exit(fail);
