# DECISIONS

Every judgement call made while building Picksy that `PLAN.md` did not already
settle, plus the deviations this build run was forced into. Section references
are to `PLAN.md`. Newest at the bottom.

---

## D0. This run has no credentials and no CLIs — local fallbacks everywhere

**Context.** The build machine has neither `gh` nor `vercel` installed, nobody is
authenticated to either, and there is no `OPENAI_API_KEY`, no Upstash Redis and no
Vercel Blob token. §13.1 says to stop in that case. The instruction governing this
run overrides that: build everything, skip only the work that genuinely needs a
remote service.

**Decision.** Every adapter named in the plan is written exactly as specified,
behind its documented interface, **and** each one carries a local fallback that
engages automatically when its environment variables are absent:

| Plan's service | Adapter | Fallback when env is absent |
| --- | --- | --- |
| Upstash Redis | `lib/redis.ts` | In-process `Map` store with the same command surface and real TTL semantics |
| Vercel Blob | `lib/blob.ts` | Multipart upload to `/api/upload/local`, written to `public/uploads` |
| OpenAI via AI SDK | `lib/model.ts` | `PICKSY_FIXTURES` mode, canned responses from `lib/fixtures.ts` |

`lib/env.ts` therefore treats every service variable as optional and exposes a
`mode` per service rather than throwing. It still throws on a variable that is
present but malformed. The app runs and is fully exercisable with `npm run dev`
and no `.env.local` at all.

**Skipped as a consequence:** the repository half of W1, the provisioning half of
W2, all of §13.2 and §13.3, and W23 (production deploy). `README.md` ends with the
exact ordered list of steps to take it live once the CLIs exist.

## D1. `cacheComponents` is off

The Next.js 16 scaffold enables `cacheComponents` and `partialPrefetching`. Both
are set to `false` in `next.config.ts`. With Cache Components enabled, Next 16
removes `export const dynamic` and `export const revalidate`, which §11.1 of the
plan relies on for its per-route cache column (`no-store` for `/s/[id]`, static
with `revalidate 3600` for `/` and `/demo`). Turning the flag off keeps the
plan's cache model expressible as written. No `runtime` export is used anywhere;
everything runs on the Node.js runtime, per §9.1.

## D2. `.ts` extensions on relative imports inside `lib/`

§15.1 requires `node:test` with `--experimental-strip-types` and test imports
that end in `.ts`. Node's type stripping does no path-alias resolution and wants
an explicit extension, so modules a test reaches must be importable as written.
`lib/` therefore imports its own siblings relatively and with the `.ts`
extension (`./env.ts`), and `tsconfig.json` sets `allowImportingTsExtensions`.
`app/` and `components/` keep the `@/` alias. `rewriteRelativeImportExtensions`
is *off*: with it on, TypeScript rejects an aliased import that carries a `.ts`
extension (TS2877), which `app/` needs for `@/lib/env.ts`.

## D3. `app/tokens` stays in the tree

W3 calls for a page that renders every token, icon and type size. It is kept
rather than deleted after the check: it is static, costs 1 kB of build output,
is marked `robots: { index: false }`, and is linked from nowhere. It is the
cheapest way for anyone touching the CSS later to see what they have broken.

## D4. Urdu is a string table, not a second rendering mode

§16.2 gives an Urdu string for every piece of chooser-facing copy and §8.5 says
Urdu renders in `--font-ur` with `line-height: 2` and `dir="rtl"` **on the
Urdu block only**. Picksy implements that as a `.ur` class plus a language
toggle in the sticky bar on chooser-facing pages, not as a routed locale: there
is no `/ur` route, no middleware, no `lang` segment. The toggle is client state
held in `localStorage`. A routed locale would double every page for copy that
is one table deep.

## D5. The vision copy travels as a data URL, not a second Blob object

§10.3 requires the model to see a 768 px copy while Blob keeps the original.
§11.2 defines `/api/options/describe` and `/api/options/regions` as taking
`{ url }`. Rather than upload a second object per option — which would double
the Blob count and leave orphans the session record cannot point at — the
browser encodes the 768 px JPEG as a `data:` URL and sends that as `url`. It is
still a URL, the request stays well inside the 4.5 MB body cap at roughly
140 kB, and the stored `Option.url` remains the original. The two routes
accept either an `https:` URL or a `data:image/*` URL and cap the latter.

## D6. `lib/http.ts` and the shape of an API error

§12 does not list a module for error responses, but §11.2 requires every error
to be `{ error: { code, message } }` with a human-safe message. `lib/http.ts`
is that one place, plus `callerIp`. Adding it beat repeating the literal in
eleven routes.

## D7. Rate limiting landed with the first route, not at W11

W11 places rate limiting after the vote page. Every POST route needs it the
moment it exists, and retrofitting it to eleven handlers is worse than writing
it once. `lib/ratelimit.ts` was written during W5 and applied as each route
was added; W11 remains the item that proves it, in `test/ratelimit.test.ts`.

## D8. The draft does not persist the vision copy

`lib/client/draft.ts` saves everything about a compose draft except `aiUrl`,
the 768 px data URL. Six of those is about 850 kB of a roughly 5 MB
localStorage budget, and losing them costs nothing: after a refresh the AI
routes fall back to the stored image URL, which they already accept.

## D9. `voterId` is minted on the first vote, not the first visit

§9.6 wants a `voterId` cookie so a repeat voter can change their pick. W8 says
"set the cookie on first visit". Setting a cookie during a server render is not
available in Next 16 outside route handlers and server actions, and the
alternatives — proxy middleware, or a round trip from the client purely to be
issued an identifier — both cost more than they are worth. Picksy instead mints
the id inside `POST /api/session/[id]/vote` and attaches it to that response.
Someone who only opens a link and looks is never given an identifier, which is
also the better answer for §9.5.

## D10. Compose is a list; the §8.2 grid is for choosers

§8.2's card grid is specified for the people picking: it is the thing the OG
image mirrors and the thing a chooser taps. Compose needs a title, a price and
a note per option, and two 160 px columns on a 375 px phone cannot hold three
inputs legibly. Compose therefore lays options out as rows — thumbnail, fields,
controls — stacked on phone and roomier from 768 px. The §8.2 grid governs
`/s/[id]`, `/demo` and the OG image, where it is specified.

## D11. No "asked by" name

The §8.3 wireframe shows "Asked by Sana". §9.3's `Session` type has no field
for it and §6.2 rules out accounts, so there is nothing to put there and
nowhere to keep it. The meta line shows the pick count and the date instead.

## D12. The nickname placeholder comes from a fixed list

§7.2 C4 wants the nickname field pre-filled with a friendly random name.
`lib/client/names.ts` holds twelve, chosen at random in the browser. Nothing is
derived from the person and nothing is stored; the field stays editable and
optional.

## D13. The demo photographs are drawn by a script

`public/demo/*` is five PNGs produced by `scripts/make-demo-images.ts` through
a small PNG encoder in `scripts/png.ts`. The repository must not carry a real
person's photograph and must not fetch one during a build. Four single options
and one counter shot holding four items, which is what the region demo needs.
The outputs are committed so a clone needs no generation step.

## D14. A tap in the region editor becomes a box, not a point

§9.3's `Region` is a rectangle: `x, y, w, h`. §7.1 P7 offers the picker a pin
*or* a box. Rather than carry two shapes, a tap places a box 20% × 16% of the
image centred on the point — big enough to be a confident target on a phone,
small enough that four fit on a counter shot. A drag still draws the exact
rectangle. The stored shape is one thing, so voting, tallying and the overlay
each have one case to handle.

## D15. The region editor measures its own frame

Letting CSS letterbox the photograph with `object-fit: contain` would mean the
frame's coordinates and the image's coordinates differ by the letterbox, and
every region would land wrong by that offset. The editor instead measures the
stage with a `ResizeObserver` and sizes the frame to the photograph's own
aspect ratio, so a frame coordinate *is* an image coordinate. That is what
makes a region mean the same thing on a 360 px phone and a 1440 px laptop.

## D16. "Mark them" is offered on every photo

§7.1 P6 shows the prompt when a photo "appears to contain several items",
which is a vision call. Picksy shows the prompt on every uploaded option
instead: it is one quiet pill, it costs nothing, and it works with the
assistant switched off, which §10.3 requires of every path. The model's
contribution (W17) is the *suggested boxes* inside the editor, on demand.

## D17. The §10.2 model probe was static, not live

§10.2 asks for a one-line probe that both model names still resolve before
wiring the app. With no `OPENAI_API_KEY` there is no live probe to run.
Instead both ids were checked against the installed provider catalogue in
`@ai-sdk/openai`: `gpt-6.1-terra` and `gpt-6-luna` are both listed, so the
plan's names stand and no substitution was needed. Nothing was recorded as a
fallback because nothing had to be. Whoever first runs this with a key should
watch the first call; `callStage` already returns `reason: 'provider'` rather
than throwing if an id has since gone.

Transcription has no name in the plan ("OpenAI transcription model"), so Picksy
uses `gpt-4o-mini-transcribe`, the cheapest listed transcription model, which
is what the $4 budget in §10.3 calls for.

## D18. Fixtures do not spend anyone's quota

`callStage` counts a call against the §11.3 daily per-IP quota *after* the
fixture short circuit, not before. A fixture costs nothing, so charging for it
would make the free demo path ration itself for no reason.

## D19. `callStage` never throws

Every stage returns either schema-valid data or one of three reasons: `quota`,
`schema`, `provider`. §10.3 requires every AI feature to be an enhancement
over a working manual path, and a function that throws invites a route to turn
a slow model into an error screen. A caller that gets `ok: false` shows a
quiet inline note and leaves the typed fields exactly as they are.

## D20. `lib/limits.ts` holds the §11.3 numbers for both sides

The browser enforces the §11.3 limits before a byte leaves the device and the
server enforces them again, because the browser is not to be trusted. That
means both sides need the same numbers, and `lib/client/*` may not import a
server module. `lib/limits.ts` imports nothing at all, so it is browser-safe
by construction, and it joins `lib/language.ts` and `lib/ids.ts` on the short
list in `test/boundaries.test.ts`. Keeping one copy is what stops the two
sides drifting apart.

## D21. A dismissed suggestion is editor state, not draft state

§W17 requires that a bad suggested box can be waved away without blocking
manual drawing. The dismissal lives in `RegionEditor` as a list of ids and
never reaches the draft, because a suggestion the picker rejected is not a
fact about the session — it is a fact about one visit to the editor. Every
run of "Find them for me" mints fresh ids, so a later suggestion in the same
place is offered again rather than silently suppressed.

## D22. The verdict card is drawn twice

Once as DOM, for the page, and once onto a 1080×1350 canvas, for the
download. The alternative was a DOM-to-image library, and §2 of the plan
rules out dependencies that only save keystrokes. Two renderings is more code
than one, but the canvas version is the only one that produces a real PNG a
person can forward, and it keeps the on-screen card free to be responsive
while the exported card stays a fixed, predictable size at WhatsApp's
compression.

## D23. The exported card crops to the winning region

When voters tapped a region inside the winning photograph, the card shows
that crop rather than the whole photo, with the region's label underneath.
This is the §5.1 feature paying off at the end of the flow: the answer to
"which of these four" is a picture of the one, not a picture of the four with
a note attached.

## D24. Open Graph tiles crop by hand, not by `object-fit`

Satori lays an image out at its natural aspect ratio, and `background-image`
with a base64 `url()` dropped some tiles outright. So `app/s/[id]/
opengraph-image.tsx` computes the cover scale itself from the option's stored
width and height, draws the photograph at that size, and lets the tile clip
the overflow. The stored dimensions are already there for exactly this kind
of arithmetic, and the result is a true cover crop at every grid shape.

## D25. OG images are inlined from disk when they are local

`lib/og.ts` reads `/uploads` and `/demo` files and hands Satori a data URL.
The obvious alternative — an absolute URL back to this app — is refused by
the OG renderer's SSRF guard for localhost, so it would work in production
and fail in every local run. Blob URLs are passed through untouched.

## D26. The demo seeds itself on demand

`scripts/seed-demo.ts` exists and works, but with no Upstash credentials the
store lives inside one process, so a seed run from the command line would be
invisible to `next dev`. `lib/demo.ts` therefore exposes `ensureDemo()`,
which writes the fixed session and its six votes only when the session is
missing, and both `/demo` and the landing page call it. That satisfies §W20's
"the demo link always works" in every configuration, and it stays idempotent:
real votes cast on the demo are never overwritten.

## D27. The landing sample sends multi-item photos to the real page

Tapping the green or red card on the landing page casts a real vote. Tapping
the photograph with four suits in it opens the session instead, because that
option cannot honestly be answered by tapping a card — the whole point of it
is choosing inside the photo, and a teaser that quietly votes for "the four
of them" would misrepresent the feature it is there to show.

## D28. The apple icon is drawn by sampling, not rasterised

`scripts/make-icons.ts` reproduces the geometry of `app/icon.svg` — rounded
square, arrow polygon, two round-capped ticks — and samples it at 4× before
averaging down to 180×180. Adding an SVG rasteriser to render one 180 px
image would have been a large dependency for a single committed file, and
§2 rules that out. The shapes are declared once in viewBox units at the top
of the script, so the two marks stay in step by construction.

## D29. Small controls grow an invisible 44 px hit area

§8.9 sets a 44 px floor and calls it non-negotiable, but two stacked reorder
arrows cannot be 88 px of row and a 44 px language pill would double the
height of the bar. Those controls keep their drawn size and carry a
transparent `::after` with `min-width`/`min-height` of `--tap`, so the thumb
target is 44 px even where the ink is not. Links inside running prose are
left alone: inflating a link in the middle of a paragraph breaks the
paragraph, and the surrounding text is not a target.

## D30. `lang` and `dir` go on the page container, not on each string

Switching to Urdu sets `lang="ur"` and `dir="rtl"` on the compose and vote
containers, and `[lang='ur']` carries the Nastaliq face and its double
leading. Option titles and prices are typed by the picker and are often
English or digits, so they are excepted back to the Latin face inside an
Urdu page. This is the §16.2 string table rendered properly rather than a
routed locale (DECISIONS D4).

## D31. The product is Picksy; the folder is still `pixie`

The user renamed the product from Pixie to Picksy after the build was
complete. The rename is carried through everywhere it is a name: this file,
`PLAN.md`, `README.md`, `AGENTS.md`, every string in the §16.2 table, the
wordmark, the Open Graph cards, the manifest, the verdict card, the privacy
note, the package name, and the identifiers that spell it out — `PixieMark`
became `PicksyMark`, `PIXIE_FIXTURES` became `PICKSY_FIXTURES`, the voter
cookie is `picksy_voter`, the draft keys are `picksy.draft.v1` and
`picksy.owned.v1`, and the demo session is `picksydemo` (ten characters,
which is what `isId('session', …)` requires — `picksydemo1` would be
eleven and would fail the shape guard).

Earlier entries in this file were rewritten to say Picksy as well. They
record decisions about a product, not about a word, and leaving half the
document under the old name would cost a reader more than it tells them.

Two things were deliberately not renamed. The working folder stays `pixie`,
because it is this session's working directory; it is being renamed to
`picksy` straight afterwards, and `PLAN.md` carries a note saying so. And
nothing was renamed in `node_modules` or the Next.js build output, which are
regenerated.

Nothing deployed exists, so changing the cookie name and the storage keys
costs nobody a vote or a draft.

## D32. Free providers first, paid last, fixtures only when there is nothing

Ali supplied three AI credentials and one instruction about them: use the free
tier first, because the OpenAI balance is about two dollars, the OpenRouter
allowance is under a dollar, and the Gemini key has no credit attached at all.

So `callStage()` is no longer a call to one provider. It is a ladder, built in
`lib/env.ts` from whichever keys are present and tried in order:

1. **Gemini** (`GEMINI_API_KEY`) — the roomiest free tier, and the only rung
   that can do all four stages including audio.
2. **OpenRouter** (`OPENROUTER_API_KEY`) — free models only, every id on this
   rung ends in `:free`. Capped at 50 calls a day across everything that uses
   the key.
3. **OpenAI** (`OPENAI_API_KEY`) — real money, so it is only ever reached when
   both free rungs have failed on the same request.

Below the ladder sit the fixtures, unchanged: no keys at all still means a
fully working app (D0).

A rung that throws, or answers with something the schema refuses, hands on to
the next rung rather than failing the request. The stage spends one unit of
the §11.3 daily quota however many rungs it takes, because which provider
answered is the app's business and not the caller's. `PICKSY_PAID_FALLBACK=0`
removes the paid rung entirely.

`npm run ai:check` asks each rung the same question with the other providers'
keys hidden, so a rung that has quietly stopped working cannot hide behind the
one below it.

## D33. The paid rung runs cheap models, not the ones in the plan

PLAN.md §10.2 names `gpt-6.1-terra` and `gpt-6-luna`. Both ids are real and
this key can reach them, but they are now the last resort on a balance of
about two dollars, and a last resort that empties the account is not one. The
OpenAI rung runs `gpt-4o-mini` for every stage and `gpt-4o-mini-transcribe`
for audio. Measured on this build, a describe call costs a fraction of a cent
and came back in 2.4 s with a usable answer.

For the same reason the §10.3 output caps now only bind the paid rung. The
free rungs get a far larger budget — six times for Gemini, twenty-four for
OpenRouter — because both of them reason before they answer, and a cap of 120
tokens buys a thoughtful silence instead of a result.

## D34. Each rung may try more than one model

A free OpenRouter model is a shared pool. Measured within ten minutes on the
same afternoon: `google/gemma-4-31b-it:free` returned 429 "temporarily
rate-limited upstream", and `nvidia/nemotron-3.5-super-vl:free` returned 503
"content safety screening is temporarily unavailable" for an image — while
the same model answered a text-only question with valid JSON.

So a rung holds a list of model ids, not one, and works down it before the
ladder moves to the next provider. Gemini and OpenAI list one each; OpenRouter
lists three. The whole ladder was exercised with the Gemini key deliberately
broken: `gemini` failed in 0.4 s, three OpenRouter models failed in turn, and
OpenAI answered — one request, five attempts, a result.

## D35. Local photographs are inlined before they are sent

`imageInputOrNull` makes a stored photograph absolute so a provider could
fetch it. On this machine that address is `http://localhost:3000`, which no
provider can reach, so with real keys every vision stage would have failed on
a locally uploaded photograph while working perfectly on a Blob URL.

`modelImage()` in `lib/ai-input.ts` reads a local file off the disk and sends
it as a data URL instead. A Blob URL and a data URL pass through untouched, so
the deployed path is unchanged.

## D36. A same-site check in front of every POST

Picksy is now deployed with real model keys behind it, and a share link is
public by design. Per-IP limits (§11.3) slow a scripted loop down; they do not
stop one, and the daily AI quota is per IP, which an attacker has more than
one of.

So every POST route now begins with `sameSite()` in `lib/http.ts`: it compares
the request's `Origin` against `x-forwarded-host` (falling back to `host`),
with `sec-fetch-site` as a cheap early out, and answers 403 with a readable
sentence when they do not match.

Four details decide whether it works at all:

- A **missing** Origin fails. That is the whole point — `curl` sends none, so
  this is what refuses the cheapest abuse. A check that only rejects a
  *mismatched* Origin stops nothing.
- `x-forwarded-host` comes before `host`. Behind Vercel's proxy `host` is not
  always the public hostname, and checking it alone rejects real traffic.
- `sec-fetch-site` is not relied on; older clients omit it.
- **POST only.** Browsers send no `Origin` on an ordinary page visit, so the
  same check on a page route would lock people out of their own share links.

`/api/upload/token` is deliberately exempt. Vercel Blob calls that route back
server to server after a client upload (`onUploadCompleted`), with no browser
Origin, so guarding it would break every upload on the deployed app.

The rule inverts with how the token is minted, which is worth stating
plainly because both halves fail only in production:

- A route using **`handleUpload`**, as Picksy's does, must NOT be guarded.
  Blob calls it back with no Origin and the gate would refuse its own
  callback.
- A route that merely **mints a token** and returns it — no callback — SHOULD
  be guarded like any other POST.

The distinction came from the Roast My session, which checked its own route
rather than copying this exemption.

This is not authentication: anyone can set a header deliberately. It is a
wall against casual scripting and against other sites, which combined with the
per-IP window, the daily quota and the byte ceilings is the right shape for a
public app on a shared budget. The real backstop remains the provider's own
spend limit.

Credit where due: the Ruko Zara session had already solved this and sent the
check over rather than having me rediscover it.

## D37. The ladder runs on a clock

Falling through three providers is only an improvement if it fits in the time
the platform allows. Every route that reaches a model declares
`maxDuration = 30`, and before this the ladder had no clock at all: measured,
a dead OpenRouter rung spent 22 s failing three times before OpenAI was even
asked, which on a slow day would have been killed by the platform with
nothing to show.

So each attempt now carries an `AbortSignal.timeout`, and the ladder as a
whole has 27 s. The per-attempt caps come from measurements rather than
taste: Gemini gets 16 s because finding the items inside a photograph takes
8-13 s on the free tier; OpenAI gets 11 s against a measured 2.4-5.6 s; and
OpenRouter gets 4 s, because it is on the ladder for cost rather than quality
and a free pool having a bad afternoon should cost seconds, not the request.
A rung tries at most two model ids for the same reason.

The part worth keeping is the reservation. A free rung may not spend the paid
rung's share: while OpenAI is still to come, everything before it is cut off
early enough to leave OpenAI its full turn, because otherwise a sulking free
pool would starve the one rung that was going to work. An attempt with too
little time left gives up its turn and the ladder carries on, rather than
ending the whole thing.

Measured after the change, with the Gemini key deliberately broken: Gemini
failed in 1.2 s, two OpenRouter models were cut off at 4.0 s each, and OpenAI
answered — a complete result in 12.9 s, against 22 s of pure failure before.

The nudge came from the Ugaao session, which pooled the three apps' routing
findings and noted that the OpenRouter rung is there for cost, not quality,
so it must fail fast.

## D38. A second ceiling, on money rather than on people

§11.3's quota is 20 AI calls per IP per day. That bounds what one person can
do; it does nothing about what the deployment can spend, because an attacker
has more than one IP and because a retry bug has none at all.

So the paid rung answers to a second counter, kept under one key for the
whole app rather than one per caller: 40 paid calls a day, deliberately well
below the balance it protects. In normal running the counter never moves,
because OpenAI is only reached when both free rungs have already failed. It
exists for the afternoon when Gemini is down and something retries in a loop.

It fails **closed**, which is the opposite of every other limiter in
`lib/ratelimit.ts`. Those must not become walls: a store that cannot count
must not take voting down with it. This one is counting someone's money, so
when it cannot count, the paid rung is refused. Nothing is stranded by that —
the free rungs and the manual path are both still there.

**A ceiling is only as real as the store underneath it.** This one counts
through `lib/redis.ts`, which on the current deployment is the in-memory
fallback — and that memory belongs to one serverless instance, so today there
is one counter per instance rather than one for the app, and every deploy
resets them all. The same is true of the §11.3 per-IP window. Neither is a
reason to drop the ceiling: it is the right shape, it costs nothing, and it
becomes a real app-wide ceiling the moment Upstash is provisioned and
`storeMode` flips. But nobody should read "40 paid calls a day" as a
guarantee while `/api/health` still reports `"store":"memory"`. The real
backstop until then is the spend limit on the provider account.

The idea is from the Roast My session, which had already put a whole-app
ceiling under its own paid calls; the caveat above is theirs too, from
measuring their own limiters against a live deployment.

## D39. Off the deprecated AI SDK calls

`AGENTS.md` says to heed deprecation notices, and three applied, all three
confirmed in `node_modules/ai/docs` rather than taken on trust:

- `generateObject` is deprecated (migration guide 6.0) in favour of
  `generateText` with `output: Output.object({ schema })`, read back from
  `result.output` instead of `result.object`.
- `system` is a deprecated fallback for `instructions` (migration guide 7.0).
- The `{ type: 'image', image }` content part is deprecated in favour of
  `{ type: 'file', mediaType, data }` (migration guide 7.0).

The file part wants a media type. Picksy reads the exact one off a data URL's
prefix or a stored file's extension, and falls back to the bare `'image'`
segment, which AI SDK 7 accepts and resolves from the bytes.

Verified after the change against a live provider rather than only compiling:
the describe stage answered through Gemini in 1.3 s with a data URL, and the
regions stage answered on the deployment with a Blob URL.

The migration was pointed out by the Roast My session.

## D40. The SDK's own retries are off

The AI SDK retries a failed call twice by default, with backoff. That is the
right default for a single provider and the wrong one here, because Picksy
already has a retry strategy and it is a better one: ask somebody else.

The cost was hidden until it was measured. An early debug line read "Failed
after 3 attempts" — one rung, three calls to the same throttled model, most
of the time spent asleep between them. With the per-attempt caps from D37
that is worse than wasteful: a rung spends its entire slice retrying a model
that is not going to answer, and the rung that would have answered never gets
its turn.

So every model call sets `maxRetries: 0` and the ladder does the retrying,
across providers rather than against one.

Measured twice, because the first attempt was worth nothing.

**The probe that measured nothing.** Pointing the ladder at a broken Gemini
key looks like a failure test and is not one: a bad key returns 400, a 4xx is
never retried, so the SDK behaves identically either way and the probe cannot
tell the two settings apart. A measurement that cannot fail is not a
measurement. The Roast My session fell into the same hole and climbed out of
it first; this entry exists because they said so.

**The probe that measured something.** A local server answering 503 — a
retryable failure — asked for one `generateText` call:

| | requests to the provider | time |
| --- | --- | --- |
| SDK default | 3 | 6,091 ms |
| `maxRetries: 0` | 1 | 5 ms |

The Roast My session built the same probe against its own ladder, without
seeing this code, and got 3 requests and 6.1 s. Two implementations that
share no code arriving at the same figure is better evidence than either run
on its own, and it is the reason this is recorded as a property of the SDK
rather than a quirk of Picksy's ladder. Neither of us could have claimed that
alone.

The general form of the trap, since a 400 and a 401 fell into it
independently: **a bad key is a 4xx, a 4xx is never retried, so any probe
built on one measures nothing.** To measure a retry you need a failure the
SDK will actually retry.

**End to end**, same ladder, same caps, the retry setting the only thing
changed, Gemini broken and the paid rung off:

| | retries on | retries off |
| --- | --- | --- |
| Gemini (400, not retryable) | 0.4 s | 0.5 s |
| each OpenRouter model | 4.0 s — the entire cap, spent in backoff | 0.5-0.6 s |
| whole free path | 8.4 s | 1.6 s |

Two things that table settles. The saving is entirely OpenRouter's, because
its failure is the retryable one; Gemini's 400 was never the problem. And a
rung with retries on does not merely run slow — it burns its whole cap asleep
and is killed mid-backoff, so it never reaches the provider that would have
answered. A throttled rung quietly takes the ladder down with it.

An earlier draft of this entry claimed 19.1 s to 1.2-2.5 s. That was wrong:
the 19.1 s came from the older configuration in D37 — three OpenRouter models
at a 6 s cap — so it credited the cap retune and the retry change to the same
decision. Corrected above against a single fixed configuration.

From the One of Us Is AI session, which hit it from the other direction: a
throttled provider spending its whole slice asleep.

## D41. The session store, and why it is not the Vercel integration

Picksy's sessions now live in Upstash Redis, created directly at
console.upstash.com rather than through Vercel's marketplace integration.

The integration was the plan, and §13.2 still says so. When the terms were
finally accepted, `--billing-plan free` was refused: *"Billing plan not
found: free. Available plans: paid (Pay As You Go), fixed_250mb…"*, every one
of them requiring a payment method.

The first reading of that was that the free plan had been withdrawn. It had
not. The One of Us Is AI session checked its own store record and found it
sitting on a plan named `free`, with no card and no pre-authorisation, taken
about twenty minutes earlier: **the marketplace free plan is one database per
Vercel account**, and that one database was already spent on another of the
five apps. The plan list says what can be provisioned now, not what an
existing store is on — so an empty list is not evidence that a store already
running is billable, and reading it that way could get a working free
database torn down. `vercel api /v1/storage/stores/<id>`, field
`billingPlan`, is what settles that.

Either way the console is the better route here, and for a reason that
outlasts this afternoon: Upstash's own free tier is **per database** rather
than per Vercel account, so the apps still to be provisioned can each have
one where the marketplace will now refuse them. 500K commands a month,
250 MB, no card. Picksy uses a few thousand commands for a demo.

Free tier, AWS, `us-east-1`. The region is chosen to sit beside the
functions, not beside the user: every read and write happens inside a Vercel
function in `iad1`, and the Blob store is in `iad1` too, so a database in
Mumbai would have put an ocean inside every request.

One consequence worth recording, from the One of Us Is AI session, which took
the integration route. **The Vercel integration sets `KV_REST_API_URL` and
`KV_REST_API_TOKEN`, not the `UPSTASH_REDIS_REST_*` names in Upstash's own
documentation.** An app reading the documented names would have found nothing
and fallen silently back to memory — a correctly provisioned store failing
exactly like no store at all. Going direct avoids that entirely, since the
console hands out the documented names, which are the ones `lib/env.ts` has
always read.

With this, D38's ceiling and §11.3's window stop being per-instance and
become what they claim to be.

## D42. Proving the store, with a real pick rather than the demo

The demo session is not proof that the store works, and it took the Ruko Zara
session to point out why. `/s/picksydemo` is seeded on demand by
`lib/demo.ts`, so whichever function instance serves the request will create
it if it is missing. On a broken store the demo therefore renders perfectly
while every pick a real person makes disappears — the one page that cannot
fail is the one page that proves nothing.

So the store was proved with a session created the way a user creates one,
through the deployed UI:

1. Two photos uploaded from the compose screen — Blob returns public URLs.
2. Titles and prices typed, question asked, link generated: `/s/4j768b24jm`.
3. The bare visitor link, with no owner key, fetched **eight times from a
   different client**: 200 every time. `EXISTS session:4j768b24jm` in Redis
   returns 1.
4. The link opened in a separate browser tab, a pick cast as a visitor:
   "No picks yet" becomes "1 pick".
5. The owner's tab, open since before that vote and never reloaded, moves to
   "1 pick" on its own.

Step 5 is the one worth keeping. The vote was written by one serverless
instance and read by another, and the §9.7 polling carried it across without
a reload — which is exactly what the in-memory store could never do, and what
`/s/picksydemo` would have hidden.

## D43. Both spellings of the Upstash variables

`lib/env.ts` now reads `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`
and falls back to `KV_REST_API_URL` / `KV_REST_API_TOKEN`.

Picksy does not need the second pair today: its store came from
console.upstash.com, which hands out the documented names (D41). The fallback
is there because of how this fails if it is ever provisioned the other way.
Vercel's marketplace integration writes the `KV_` pair, `storeMode` falls back
to `'memory'` when it finds nothing, and nothing anywhere says so — a
correctly provisioned, correctly connected store, with the app quietly
running on a fallback that cannot serve a share link. Two sibling sessions
hit or nearly hit it in one afternoon, which is enough evidence that the
trap is worth closing rather than remembering.

Preferring the documented pair keeps local `.env.local` setups and the
current deployment working exactly as they do now; the `KV_` names are only
consulted when the documented ones are absent.

## D44. The asker's words set their own direction

Found by clicking, not by a test. A session whose question is in English,
viewed with the page switched to Urdu, rendered as `?the shop` — the question
mark jumped to the left-hand end of the line.

Nothing was wrong with the translation or the RTL layout. The page is
correctly `dir="rtl"` in Urdu, and in a right-to-left paragraph an English
sentence's trailing punctuation belongs to the paragraph, so the browser puts
it on the paragraph's trailing side. The bug is that the question is not part
of the paragraph: it is the asker's own words, and they run whichever way
*they* are written, not whichever way the viewer's interface runs.

So the question, the option titles and the reasons people leave now carry
`dir="auto"`, which takes direction from the text's own first strong
character. An Urdu question reads right to left, an English one left to
right, in either interface language. The surrounding page direction is
unchanged.

The attribute alone was not enough, and the first attempt shipped without
working. `.ur` in `app/globals.css` set `direction: rtl`, and a CSS
`direction` beats the `dir` attribute, so the markup said one thing and the
stylesheet quietly won — the served HTML carried `dir="auto"` while the
computed direction stayed `rtl`. The rule is now `.ur:not([dir='auto'])`,
with `[dir='auto'] { text-align: start }` so such text aligns to its own
start edge rather than the page's.

Worth noting that the stylesheet already carried a comment saying a
photograph's title "is whatever the picker typed, often English" and gave it
the Latin face inside an Urdu page. The thought was right and stopped one
step short: it fixed the letterforms and left the direction.

This matters more here than it looks: Picksy is for Pakistan, where a seller
may well write option titles in English, ask the question in Urdu, and send
the link to people whose phones are set to either.

## D45. The voice path had never been run

Asked whether anything remained, I went to answer "the server side of voice is
proven, only the microphone is untested" — and checked first. It was not
proven. `transcribeAudio()` had never executed: no test covered it, and
`npm run ai:check` exercised the text stages only. The whole of W15's server
half was written, reviewed, deployed and never once run, and I had said
otherwise in the previous turn.

A microphone is not needed to run it. Windows synthesises speech
(`System.Speech.Synthesis`), so a WAV of a plausible sentence can be posted
to the endpoint like any recording. Against production:

- `POST /api/transcribe` with a spoken WAV → 200 in 6.7 s, returning
  "Which one for the mehndi? The green one is 22,000 rupees and the red one
  is 19,500." It heard *mehndi* and wrote the prices as numerals.
- `POST /api/options/structure` on that transcript, with the two demo photos
  → the question, and two options titled "Green mehndi outfit" (22,000) and
  "Red mehndi outfit" (19,500), in 2.8 s. Run again with deliberately broken
  image URLs it still answered from the transcript alone, titling them
  "Green one" and "Red one" — so the photos sharpen the result rather than
  carry it.

What remains untested in voice is now only the browser's microphone capture,
which needs a person to hold a phone and speak.

The lesson is about where confidence came from. The code was reviewed, typed,
linted and deployed, and every one of those is a statement about the code's
shape rather than about whether it runs. Nothing is proven until it has run
once, and "there is no way to test this" deserves a minute's thought before
it is believed — here the test took two commands.

## D46. The field goes dark, and the brief that made it timid

PLAN.md §8 asked for "quiet scaffolding": a near-white page, 10px corners,
a type scale stopping at 32px, "no decorative colour near an image". That
brief was followed faithfully and the result was a page that apologised for
itself. Asked to look at it fresh, the owner's verdict was that it "isn't
wow", and they were right.

The reasoning behind §8 was sound — the photographs are the product — but it
drew the wrong conclusion. A photograph does not show best on a white sheet;
it shows best in a dark room with the light on it. So the field is now a deep
aubergine with a soft warm wash in the top third, the cards stay cream, and
the photographs sit on the field like prints on a gallery wall. The rule §8
was protecting is intact: still no gradient over a photo, no decoration
inside an image.

The rest of the move:

- Four typefaces where there were none: Bricolage Grotesque for display,
  Inter for body, JetBrains Mono for the small uppercase labels, Noto
  Nastaliq Urdu properly loaded rather than hoped for from the system. All
  self-hosted by Next.js at build, so no third-party request at runtime.
- A hero scale that clamps up to 5rem, against the old ceiling of 2rem.
- Radius 10px → 20px on cards and 28px on sheets.
- Two colours where there was one, each carrying a distinct fact: coral is
  the option *you* picked, gold is the option that is *winning*. The old
  design used green for both the leading bar and the generic bar, which
  said nothing.

This is a deliberate departure from a written instruction in PLAN.md, made
on the owner's explicit say-so, and it is recorded here rather than quietly
applied.

## D47. Lead with the problem, not the feature list

The first attempt at the new landing page put the two clever features —
marking regions inside one photo, and voice entry — side by side as the
hero. The owner's correction was that this advertises the trick and not the
point.

The point is a real and specific situation: someone far away, often an older
relative, often between Asia and wherever the family has moved to, sends a
burst of photographs to a chat and asks which one. The person receiving them
scrolls, loses track, and answers "the green one" when two of them are green.
Nothing is counted, nobody else's opinion is gathered, and it only ever works
one-to-one.

So the page now opens on that, and shows it: a mock group chat full of
thumbnails and crossed wires on the left, the same moment answered on the
right — three bars, a clear leader, and three named people with their
reasons. Only after that come the three things that make it work: one link
for one person or twenty, tapping the exact item inside a photo, and names
with reasoning rather than a bare count. Voice and AI fill now sit last,
labelled as what they are — conveniences, not the pitch.

The feature that was hardest to build is not automatically the feature worth
leading with.

## D48. A mark that says what the product does

The old logo was a cursor with two sparkles in an orange square. It said
"click something, with AI", which describes a great many things and this
product no better than any of them. At 16px the sparkles became noise.

The new mark is four rounded squares in a grid, three of them muted and the
fourth coral with a tick: four things, one picked. It is the product's whole
idea at any size, and it survives the favicon.

## D49. Real photographs instead of generated swatches

The demo content was five PNGs of diagonal colour stripes produced by a
script, standing in for outfits. They made every screenshot look like a
test fixture, which is what they were.

They are now real photographs from Unsplash, whose licence permits this use
without payment or attribution (credited in the README regardless):

- `shop-window.jpg` — four mannequins in a shop window, shot through the
  glass. This one earns its place: it is exactly the photograph someone
  actually sends, four outfits in one frame, and the demo's four regions are
  boxed over the four mannequins.
- `green-jora.jpg`, `red-kurti.jpg`, `blue-sari.jpg`, `yellow-sari.jpg`.

Generating images with Figma AI was offered first and would have matched the
script more exactly, but it spends the owner's credits and they had not
answered, so the free route was taken rather than their money. The generator
script `scripts/make-demo-images.ts` is deleted; it has nothing left to make.

## D50. Links that say what they are

A link read `/s/4j768b24jm`. Pasted into a chat by someone's mother, that
looks like something you should not tap, and it tells the person receiving
it nothing about what they are being asked.

Links now read `/s/mehndi-4j768b24jm` — a slug built from the question,
falling back to the option names when the question is thin, capped at 40
characters, with filler words dropped so "Which one should I order for the
shop?" becomes `order-shop`.

The important part is where the id sits: **last**. The slug is decoration in
front of it and `resolveSessionId` throws it away, taking the final ten
characters after a hyphen. Three things follow, and they are the reason for
the design:

- A slug can never collide, so it needs no uniqueness check and no round
  trip to the store.
- Every link already sent keeps working, including bare-id links from before
  this change, and links whose slug no longer matches a renamed session.
- Junk is rejected on shape alone, before any lookup.

A question written only in Urdu slugs to nothing, and the link stays a bare
id rather than carrying a line of percent-encoded Nastaliq that nobody could
read or retype. `test/slug.test.ts` covers that case, the old-link
guarantee, and traversal junk.

## D51. Typefaces with a point of view

The first pass used Bricolage Grotesque over Inter. The owner's read was
that it "looks very ai-ish", and that is fair: it is the pairing every
generated landing page arrives with.

The display face is now **Fraunces**, loaded as a variable font with its
`SOFT` and `WONK` axes turned up, and the accent phrase of the headline set
in its italic. It is an old-style serif with soft, slightly irregular
serifs — warm and a bit hand-cut rather than machined. Body is **Instrument
Sans**, labels are **DM Mono**.

Two constraints shaped the choice. It had to be elegant without being
bridal: no script face, nothing that would make the product read as
women's-wedding-only when it is equally for a man buying a belt or a shop
owner asking customers. And it had to survive next to Nastaliq.

One trap worth recording: passing `weight` and `axes` together to
`next/font/google` fails the build with "Axes can only be defined for
variable fonts when the weight property is not specified". Naming weights
pins the font to static cuts. Leaving `weight` out is what loads the
variable font and makes the axes available at all.

## D52. The scene is local, or it is nobody's

The first draft of the landing copy had a mother in Karachi and a daughter
in Toronto. The owner cut it: the market is Pakistan, and the diaspora
framing makes the reader a spectator.

The scene is now one that the reader has lived. Ammi is three hours into
Anarkali, the uncle at the shop has pulled out eleven suits, she video-calls
and the signal is gone, and you are in a lecture unable to tell which green
she means. The mock chat is in the register people actually type — "beta
kaunsa lun?", "dono green hain", "uncle says is wala better hai", "which one
is is wala" — and the eyebrow names real bazaars.

This is also why the product is not pitched as diaspora software. The
distance that matters is usually a few kilometres and a lecture, not an
ocean.

## D53. Colour from a supplied palette

The owner supplied five colours and asked the product to be built from them
rather than from anything invented:

| Role | Colour | |
| --- | --- | --- |
| The field, every page | Dark green | `#0A3323` |
| Winning, the leading bar | Moss green | `#839958` |
| Every card, sheet and input | Beige | `#F7F4D5` |
| Primary action, your own pick | Rosy brown | `#D3968C` |
| Raised panels, the warm wash | Midnight green | `#105666` |

The mapping is not arbitrary. Moss and rose carry two different facts that
the old design conflated: rose is the option **you** picked, moss is the
option that is **winning**. Deep green also happens to be the right room for
photographs of mehndi clothes, which is most of what this product holds.

One correction the palette forced: the primary button started as white text
on rosy brown, which is 2.4:1 and fails. It is dark green on rosy brown,
which is 5.4:1.

## D54. Fonts as dependencies, not a stylesheet trick

The owner's read of the typography was that it looked "very AI-ish" and
that I was "just playing with the built-in font styles". The second half
was not quite true — `next/font/google` does self-host — but the first half
landed, and the fix was to choose properly rather than to argue.

Typefaces are now npm packages, pinned in `package-lock.json` and served
from our own origin:

- `@fontsource/instrument-serif` — display. One weight and one italic,
  which is the discipline: headings get their presence from size and from
  the italic, never from being thickened.
- `@fontsource-variable/hanken-grotesk` — body. Warmer and rounder than
  Inter, which every generated page arrives wearing.
- `@fontsource/space-mono` — the small uppercase labels, where its slightly
  odd shapes do real work.
- `@fontsource/noto-nastaliq-urdu` — Urdu, now actually shipped rather than
  hoped for from the reader's system.

Fraunces went out with its `SOFT`/`WONK` axis settings; Instrument Serif has
no such axes and the leftover `font-variation-settings` would have been dead
CSS.

## D55. The field turns light

The dark aubergine of D46 became a dark green under the supplied palette,
and the owner's verdict was that text on it was not readable and the whole
thing looked "delish" rather than usable. Both fair.

The field is now rose gold: a blush `#f4e6e1` warmed by a `#fbf0e6` wash at
the top, with dark green `#0a3323` as the ink. That is a contrast ratio of
roughly 12:1 for body text, against the squint-and-hope of light text on a
saturated ground.

Three consequences worth recording, because each one was a real change and
not a recolour:

- **The primary button is deep green, not rose.** Rose on blush is barely a
  button. The earlier dark-field version had the opposite problem — white on
  rosy brown at 2.4:1 — so this control has now been wrong in both
  directions and is finally right at about 11:1.
- **The chat panel stays dark on purpose.** The muddle on the left and the
  answer on the right should not look like the same kind of place, so the
  group-chat mock keeps the deep green gradient while everything around it
  went light.
- **`--on-field` now resolves to ink.** The name survives from the dark
  design and every rule that used it kept working, which is the argument for
  having named the token by its job rather than by its colour.

## D56. Drawings, not photographs

Real photographs of people in clothes were wrong twice over. They put
strangers' faces on a page about choosing between objects, and the owner's
reaction to them was that they "look very weirdish" and out of place — which
they did, next to flat colour and a serif.

`npm run art` now draws the demo artwork: flat silhouettes, no faces, no
people, in the palette's own colours. SVG, a few hundred bytes each, crisp
at any size, and regenerable when the palette moves again.

Generating them with Figma AI was offered and approved, and I did not do it.
An image model would have produced five illustrations with five slightly
different ideas of line weight and perspective, which is exactly the
out-of-place quality being complained about, and it would have spent the
owner's credits to get there. Hand-drawn geometry is the cheaper and more
consistent tool for four flat shapes. This is on the record because it is a
case of not doing what was approved, and the owner can overrule it.

## D57. Not a clothes app

Every example in the product was an outfit: the demo session, the artwork,
the hero. The owner pointed out that this quietly tells the reader Picksy is
for clothes, when the same link settles a cake design, a wholesaler's stock
list, or which sofa goes in the drawing room.

So the tagline returns to **"One link. Everyone picks."** — plainer than
"She's in the bazaar. You're not.", and the owner was right that it was the
better line. The bazaar keeps the lead, because it is the scene everyone
recognises, but it is now the first of six tiles rather than the whole
pitch: the home business, retail and wholesale, furnishing a room, the group
decision, and anything you can photograph.

The demo session moved with it. It is now "Which one for the drawing room?"
over a shelf of four ordinary objects — a cushion, a pot, a lamp, a chair —
which demonstrates the region feature better than four suits ever did,
because nobody has to know what they are looking at to understand that there
are four of them and you can tap one.

## D58. The logo is traced, not redrawn

The owner supplied artwork: a bold question mark read as a face in profile —
the counter is its eye, the dot is a card with a clothes hanger, and a cursor
arrow sits at the jaw. The question, the thing being chosen, and the act of
choosing, in one shape. It is a much better mark than the four-squares grid
of D48, which only ever described a feature.

I tried twice to redraw it by hand from the picture and failed twice: the
first attempt was a rounded head-shaped blob with no counter at all, the
second a detached horseshoe with the facial plates floating beside it.
Authoring bezier curves blind against a reference is guessing, and it was
not converging.

So `npm run logo` traces the artwork itself (`scripts/trace-logo.py`):
classify every pixel as plum, pink or background, follow the crack boundary
of each region into closed rings, simplify with Ramer–Douglas–Peucker, then
fit Catmull-Rom curves that keep turns sharper than 52° as hard corners —
the mark has both soft curves and chunky angles and needed to keep both.

Three things that had to be got right, each of which was wrong first:

- **A closed ring collapses under plain RDP.** Feeding it a path whose start
  equals its end gives a zero-length baseline, every point measures zero
  distance from it, and the whole loop simplifies to two points. Every ring
  came back as a straight line. It now splits each ring at its far side and
  simplifies the two arcs.
- **Plum draws over pink, not under.** Plum is the outline, the hard shadow,
  the eye and the hanger — all of it sits on top of flat pink. Drawing pink
  last buried the hanger completely.
- **One morphological iteration, not two.** Two closed over the hanger's thin
  strokes before tracing even began.

The output is written twice: `public/brand/picksy-mark.svg` and
`components/mark.ts`, which `PicksyMark` and `app/icon.svg` both use, so the
header mark and the favicon cannot drift. `app/apple-icon.tsx` rasterises the
same paths at build time, because Apple's icon slot will not take an SVG and
a hand-made PNG copy would have been a third version to keep in step.

One limit worth stating: this mark carries real detail, so below about 28px
it reads as a pink smudge. The header, the verdict card and the privacy page
were all sized up to suit it. A 16px favicon is inherently lossy here.

## D59. Clothes stay the example

D57 moved the demo to a shelf of furniture, on the reasoning that generic
objects prove the product is not clothes-only. The owner's correction: that
threw away the attractive, recognisable case to make a point better made
elsewhere. The mother-and-daughter bazaar scenario is the main use case and
the one that sells.

So the demo and the landing page's region demo are outfits again — four on a
rack, plus a green jora and a red kurti — and the six use-case tiles remain
the only place the other scenarios are named. Breadth belongs in the tiles;
the example should be the case people recognise.

## D60. ffmpeg instead of Remotion, for the clock

The film was specified as Remotion for composition and ffmpeg for the mix.
Mid-build the owner set a ten-minute deadline, and Remotion wanted its own
Chrome download, a bundle step and a frame-by-frame render of ~2,900 frames.
ffmpeg does a push-in and an overlay in seconds, so the whole composition
moved there.

What that costs: the motion is a `zoompan` push toward each beat's focus
point rather than real keyframed animation, there are no spotlight rings,
and the cuts are hard rather than crossfaded. What it keeps: every still is
a real screenshot of the deployed site, every scene's length is the measured
length of its own narration clip, and the subtitle band is rendered in
Chrome with the product's own typefaces rather than ffmpeg's `drawtext`.

Three failures worth recording, all of them the concat demuxer:

- **Relative paths in a concat list resolve against the list file**, not the
  working directory. The first encode was 0.8 seconds: ffmpeg found only the
  head of silence.
- **The demuxer takes its parameters from the first file and silently drops
  what does not match.** The TTS clips do not all come back byte-identical,
  and two thirds of the narration vanished without an error — 29.6s of a
  88s script. Every part is now re-encoded to 48kHz stereo s16 first.
- **`-shortest` then trimmed the video to the truncated audio**, which is
  what made the first symptom look like a video problem.

Narration is `gpt-4o-mini-tts`, voice `nova`, with an `instructions` string
steering a warm, measured product-demo read; one clip per beat, mixed with
0.45s gaps, a 0.8s head and a 1.4s tail, normalised to -16 LUFS.
