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
| Models | OpenAI through the AI SDK | `PICKSY_FIXTURES` canned responses (`lib/fixtures.ts`) |

`GET /api/health` reports which of the three is live:

```
{"ok":true,"store":"memory","blob":"local","ai":"fixtures"}
```

The in-memory store lives inside one process, so sessions do not survive a dev
server restart and `npm run seed:demo` cannot reach the running server. `/demo`
and the landing page therefore seed the sample session on demand.

## Environment variables

| Name | Needed for | Absent means |
| --- | --- | --- |
| `UPSTASH_REDIS_REST_URL` | Session and vote storage | In-memory store |
| `UPSTASH_REDIS_REST_TOKEN` | Same | In-memory store |
| `BLOB_READ_WRITE_TOKEN` | Direct-to-Blob uploads | Local `public/uploads` |
| `OPENAI_API_KEY` | Transcription, structure, describe, regions | Fixture responses |
| `NEXT_PUBLIC_SITE_URL` | Absolute share links and OG URLs | `http://localhost:3000` |
| `PICKSY_FIXTURES` | Force fixture mode even with a key | Off |

`lib/env.ts` is the only file that reads `process.env`. Never commit `.env*`.

## Taking it live

Nothing below has been run: this build was done on a machine with no GitHub CLI,
no Vercel CLI and no credentials, so the repository is local-only and has never
been deployed. These are the steps, in order, once those tools exist.

1. Install and sign in to both CLIs, once per machine:
   ```powershell
   npm i -g vercel
   ```
   ```powershell
   gh auth login
   ```
   ```powershell
   vercel login
   ```
2. Create the repository from this folder and push `main`:
   ```powershell
   gh repo create picksy --private --source=. --remote=origin --push
   ```
3. Link the Vercel project:
   ```powershell
   vercel link --yes --project picksy
   ```
4. Add the storage the real adapters expect:
   ```powershell
   vercel integration add upstash
   ```
   ```powershell
   vercel blob store add picksy-images
   ```
5. Add the model key and the site URL to the project's environment. Use the
   existing Ruko Zara OpenAI key:
   ```powershell
   vercel env add OPENAI_API_KEY production
   ```
   ```powershell
   vercel env add NEXT_PUBLIC_SITE_URL production
   ```
6. Pull everything into a local `.env.local` and confirm the real adapters come
   up — `/api/health` should report `upstash`, `vercel-blob` and `openai`:
   ```powershell
   vercel env pull .env.local
   ```
   ```powershell
   npm run build
   ```
7. Deploy to production:
   ```powershell
   vercel --prod
   ```
8. Seed the sample session against the real store, so `/demo` is instant:
   ```powershell
   npm run seed:demo
   ```
9. Walk the §15.2 checklist in PLAN.md on a real phone, on mobile data: compose
   with six camera photos, compose by voice, compose with the microphone blocked,
   vote from three devices, mark four regions in one photo, paste the link into
   WhatsApp and check the preview, close the session, delete it.
10. Put the production URL in this README and in `NEXT_PUBLIC_SITE_URL`.

## What is not done

- **No repository, no deployment.** Steps 1–10 above have never been run.
- **No real-device pass.** The responsive work was done at 360, 390, 414, 768,
  1024, 1280 and 1440 px with browser viewport emulation. A real Android phone
  and a real iPhone are still owed, particularly for the sticky footer against
  the iOS URL bar and for Nastaliq rendering.
- **The AI stages have only ever run against fixtures.** The prompts, schemas
  and the `callStage` wrapper are complete and tested, but no request has gone
  to a provider, so prompt quality is unproven.
