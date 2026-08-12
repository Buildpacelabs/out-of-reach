# out-of-reach

A single-page letter. One static HTML file, no framework, no dependencies, no build step.

## What it is

An unsolicited letter written from public evidence only, sent to one person as one link.
It is `noindex,nofollow` and the link is the only way in.

The whole page hangs off one sentence its recipient published themselves, quoted verbatim:

> India has only about 900 registered investment advisers for hundreds of millions of people,
> so real, unbiased advice is out of reach for almost everyone.

The argument is that the fix they wrote for that is 664 words long and lives where only people
who already found them can read it. **Free to start is not the same as free to find.**

Three-layer disclosure: skim / `+ Read the case` / `[i] What I saw · Source · What I'm
assuming`. The assumption row is the loudest thing in every note, on purpose.

## The gate

```bash
node lint.mjs index.html
```

**One: don't break the brand it borrows.** The page uses another company's design tokens for
the length of one document. Their mark colour is refused anywhere it could paint a pixel — in
the CSS, in an inline style, as `rgb()`, or in prose outside `<samp>`. The page states that
exclusion out loud, so a violation would make the page a liar about itself.

**Two: it is a letter from one person.** Two rules exist only because this draft replaced an
earlier agency version — any agency name fails the build, and so does the first-person plural
anywhere outside the one sentence where "we" means the two people in the conversation.

**Three: the premise must stay theirs.** The build fails if their sentence is paraphrased, and
it fails if their stale "about 900" appears without the figure actually checked against SEBI's
register (1,042, as on 12 August 2026) within 1,200 characters. Quoting a number you know is
out of date, without saying so, is the exact failure the page argues against.

**Four, and it matters most: keep dead claims dead.** The research investigated, believed and
then disproved a long list of claims — several of them written down as findings before anyone
checked. Each is now a failing test. Among them:

- a "only 100 spots at launch" detail that **could not be verified from any public source**,
  and which would have been unfair even if true, because a controlled beta is normal
- "investment bankers" — they are investment **advisers**, and the distinction is the premise
- any framing of the gated launch as hypocrisy
- market sizes, funding figures, follower counts, legal conclusions, accusations of bad faith
- any promised outcome: no forecast, no multiple, no ranking promise
- any fixed rank ordinal, because three checks in one day returned six, seven and nine organic
  results and the target moved between fourth and fifth

Absolute claims (`nobody`, `never`, `none of`) are reported as warnings for a human to clear.
Each survivor has to be about the sender or independently verifiable.

Size is gated on compressed transfer: 28KB budget, ships at about 12KB.

### Proving the gate works

Every rule was verified by injecting a violation and confirming it was caught — **30 of 30**.
A lint that passes because its regexes are broken is worse than no lint.

One rule had to be rewritten during that process. The "900 must appear near 1,042" check was
first written as a regex lookahead bounded by `[^<]`, which cannot cross a tag boundary, so it
fired even though the checked figure was two elements away. It is now a proximity test on the
decoded visible text.

## Deploying

```bash
vercel deploy --prod
```

Then confirm the deployed bytes are the bytes you wrote:

```bash
curl -s -L https://out-of-reach.vercel.app/ -o /tmp/live.html && shasum -a 256 index.html /tmp/live.html
```

`og.png` must return 200, `image/png`, at 1200x630.
