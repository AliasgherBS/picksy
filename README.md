# Pixie

**One link. Everyone picks.**

Pixie turns "which one should I get?" from a mess of WhatsApp photos into a single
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

Pixie runs with **zero credentials**. With no environment variables set it uses an
in-memory session store, writes uploads to `public/uploads`, and serves canned AI
responses. See "Local fallback mode" below.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on http://localhost:3000 |
| `npm run build` | Production build |
| `npm test` | Unit tests (`node:test`, native TypeScript) |
| `npm run lint` | ESLint |

