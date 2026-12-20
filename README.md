# Picksy

**One link. Everyone picks.**

Picksy turns "which one should I get?" from a mess of WhatsApp photos into a single
shareable link with a live answer. Photograph 2–6 options, say out loud what they
are, and send one link. Everyone taps the one they like — including the exact item
*inside* a photo that holds four of them — and you watch the answer arrive.

Built for the Banao Express buildathon by team Aalo'es. The full specification is
in [PLAN.md](PLAN.md); every judgement call made while building is in
[DECISIONS.md](DECISIONS.md).

## Run it locally

```
npm install
npm run dev
```

Picksy runs with **zero credentials**. With no environment variables set it uses an
in-memory session store, writes uploads to `public/uploads`, and serves canned AI
responses. See "Local fallback mode" below.

Then: open http://localhost:3000, press **Ask people**, add two or more photos
(there are some in `public/demo`), and send yourself the link. `/demo` always
opens a sample session that already has votes on it.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm test` | Unit tests (`node:test`, native TypeScript) |
| `npm run lint` | ESLint |
| `npm run seed:demo` | Create the fixed demo session (idempotent) |
| `npm run make:icons` | Redraw `app/apple-icon.png` from `app/icon.svg` |

## How it is put together

| Area | Where |
| --- | --- |
| Pages and API routes | `app/` |
| Server logic — sessions, votes, store, AI | `lib/` |
| Browser-only helpers — upload, recorder, polling, draft | `lib/client/` |
| Components | `components/` |
| Generators for committed assets | `scripts/` |

Module boundaries are enforced by `test/boundaries.test.ts`: `app/api/*` and
`lib/*` are server-only, `components/*` and `lib/client/*` are browser-only and
may import only `lib/language.ts`, `lib/ids.ts`, `lib/limits.ts` and types,
`lib/model.ts` is the only file that touches the AI SDK, and `lib/redis.ts` is
the only file that constructs a Redis client.

## Local fallback mode

Every external service has a real adapter and a local stand-in behind the same
interface. The stand-in engages automatically when its environment variables are
absent, so the whole product is exercisable on a laptop with no accounts.

| Service | Real | Local fallback |
| --- | --- | --- |
| Session store | Upstash Redis | In-memory map with TTLs (`lib/redis.ts`) |
| Image storage | Vercel Blob, uploaded direct from the browser | `POST /api/upload/local` writes `public/uploads` |
| Models | A ladder of providers, free ones first (see below) | `PICKSY_FIXTURES` canned responses (`lib/fixtures.ts`) |

`GET /api/health` reports which of the three is live:

```
{"ok":true,"store":"memory","blob":"local","ai":"gemini","aiLadder":["gemini","openrouter","openai"]}
```

## Which model answers

Picksy asks four things of a model: turn a recording into text, pull options
and prices out of that text, write a title for a photograph, and find the
separate items inside one photograph. Any of the three providers below can do
the first, second and fourth; only Gemini and OpenAI can do audio.

They are tried in order, and the order is about money rather than quality:

| Rung | Models | Costs |
| --- | --- | --- |
| 1. Gemini | `gemini-flash-lite-latest`, `gemini-flash-latest`, `gemini-3.5-transcribe` | Free tier |
| 2. OpenRouter | `:free` models only, two tried per request | Free, ~50 calls a day |
| 3. OpenAI | `gpt-4o-mini`, `gpt-4o-mini-transcribe` | Real money — last resort only |

A rung that fails, or answers with something the schema refuses, hands the
request to the next rung; the caller sees one answer and spends one unit of
its daily quota either way. The whole ladder runs on a 27-second clock, under
the 30 seconds every model route allows, and a free rung is never allowed to
spend the paid rung's share. The SDK's own retries are off, because the
ladder is the retry strategy: with the retry setting as the only thing
changed, ruling out both free rungs takes 1.6 s rather than 8.4 s, because a
rung with retries on spends its whole cap in backoff and dies before reaching
the next one. Set `PICKSY_PAID_FALLBACK=0` to drop rung 3 and
never spend anything. With no keys at all, every stage uses fixtures.

`npm run ai:check` asks each rung the same question with the other providers'
keys hidden, which is the only way to tell a working rung from one that is
being covered for by the rung below it:

```
ladder: gemini > openrouter > openai

yes  gemini        1138 ms  {"title":"Red patterned print","note":"Geometric design with diagonal stripes"}
NO   openrouter   22125 ms  (provider)
yes  openai        2404 ms  {"title":"Red patterned fabric","note":"Diagonal stripes add texture."}
```

A `NO` on the free middle rung is normal: those pools are shared and are
regularly rate-limited upstream. It costs nothing but a slower first answer.

**The free quotas are shared.** One key per provider serves all four Banao
apps, so the ~50 free OpenRouter calls a day and the Gemini free tier are a
common pool, not a per-app allowance. Use `PICKSY_FIXTURES=1` for interface
work and save the live calls for testing what the models actually do.

The in-memory store lives inside one process, so sessions do not survive a dev
server restart and `npm run seed:demo` cannot reach the running server. `/demo`
and the landing page therefore seed the sample session on demand.

## Environment variables

| Name | Needed for | Absent means |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Session and vote storage | In-memory store |
| `UPSTASH_REDIS_REST_TOKEN` | Same | In-memory store |
| `BLOB_READ_WRITE_TOKEN` | Direct-to-Blob uploads | Local `public/uploads` |
| `GEMINI_API_KEY` | Rung 1: all four stages, free | Ladder starts lower |
| `OPENROUTER_API_KEY` | Rung 2: everything but audio, free | Ladder skips it |
| `OPENAI_API_KEY` | Rung 3: all four stages, paid | Ladder has no paid rung |
| `PICKSY_PAID_FALLBACK` | Set to `0` to refuse to spend money, ever | Paid rung allowed |
| `NEXT_PUBLIC_SITE_URL` | Absolute share links and OG URLs | `http://localhost:3000` |
| `PICKSY_FIXTURES` | Force fixture mode even with a key | Off |

`lib/env.ts` is the only file that reads `process.env`. Never commit `.env*`.

## Live

Picksy is deployed: **https://picksy-amber.vercel.app**

| Piece | State |
| --- | --- |
| Vercel project | `picksy`, under `aliasgherbs-projects` |
| Image storage | Vercel Blob store `picksy-images`, public access |
| Models | All three keys set as Production secrets; ladder reports `gemini > openrouter > openai` |
| Session store | **Not provisioned.** Falls back to the in-memory map, which does not work in production — see below |
| Repository | [AliasgherBS/picksy](https://github.com/AliasgherBS/picksy), private. Vercel builds from `master` on every push |

What was deployed with, for the record:

```powershell
npx -y vercel@latest link --yes --project picksy
```

```powershell
npx -y vercel@latest blob create-store picksy-images --access public --yes
```

```powershell
npx -y vercel@latest --prod --yes
```

`blob create-store` links the store to the project and writes
`BLOB_READ_WRITE_TOKEN` into Production, Preview and Development by itself.
Keys go in with the value on stdin, one per environment:

```powershell
"$env:GEMINI_API_KEY" | npx -y vercel@latest env add GEMINI_API_KEY production --sensitive
```

Two limits ride on that same store, so they are weaker than they look until
it is real: the per-IP request window, and the app-wide ceiling of 40 paid
model calls a day. In memory mode each serverless instance keeps its own
counter and every deploy resets them. Both become app-wide the moment Upstash
is provisioned; until then the provider's own spend limit is the real
backstop.

### The one thing still missing: Redis

`/api/health` on the deployment reports `"store":"memory"`, and an in-memory
store cannot work on Vercel. Next puts pages and route handlers in separate
functions, each with its own memory, so a session created by one is invisible
to the other. Measured on the live deployment, same session, seconds apart:
`GET /api/session/<id>` answered 200 three times out of three while
`GET /s/<id>` answered 404 four times out of four.

Provisioning Upstash needs one browser click from the account owner, because
Vercel will not accept marketplace terms from a CLI:

```powershell
npx -y vercel@latest integration add upstash/upstash-kv --non-interactive --name picksy-redis --billing-plan free
```

It answers `integration_terms_acceptance_required` with a `verification_uri`.
Once the terms are accepted, re-run that same command, then redeploy. The
store adapter needs no code change: `lib/env.ts` switches to Upstash the
moment `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` exist.

### After that

1. Redeploy and confirm `/api/health` reports `"store":"upstash"`.
2. Seed the sample session against the real store so `/demo` is instant:
   ```powershell
   npm run seed:demo
   ```
3. Walk the §15.2 checklist in PLAN.md on a real phone, on mobile data:
   compose with six camera photos, compose by voice, compose with the
   microphone blocked, vote from three devices, mark four regions in one
   photo, paste the link into WhatsApp and check the preview, close the
   session, delete it.
4. Deployments now come from GitHub: pushing to `master` builds production,
   and any other branch gets a preview URL. To deploy from the working tree
   instead, `npx vercel --prod --yes` still works and bypasses git entirely.
