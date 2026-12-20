# Picksy

**One link. Everyone picks.**

Live: https://picksy-amber.vercel.app
Repository: https://github.com/AliasgherBS/picksy
Demo video: `picksy-demo.mp4` (1920×1080, narrated)

## The problem

Your mother is three hours into Anarkali and the uncle at the shop has pulled
out eleven suits. She video-calls you; you are in a lecture and the signal is
gone. So she sends photographs on WhatsApp instead — eleven of them, in bulk,
and often three outfits in a single picture. You cannot say "the green one"
when two of them are green, and she cannot tell which one you mean.

WhatsApp is one-to-one and it has no way to point at anything.

## What Picksy does

She puts the photos into one link and sends it — to you, or to the whole
family group. Everyone who opens it taps the one they prefer, adds their name
and a line of reasoning, and the picks land live while she is still standing
at the counter.

- **Two to six photos.** No app, no sign-up, no account for anyone.
- **Regions.** More than one thing in a photo? Mark them, and people tap the
  exact item rather than describing it.
- **Voice and AI fill.** Hold the button and say what they are, or let it read
  the photos and write the details itself.
- **Names and reasons.** You learn *why*, not just the count.
- **Readable links.** `/s/mehndi-4j768b24jm`, not a string of characters.
- **Urdu throughout**, with correct right-to-left rendering.

The bazaar is the case everyone recognises, but nothing in the product is
about clothes: it works the same for a home business showing cake designs, a
wholesaler sending the week's stock, or three friends choosing a venue.

## Built with

Next.js 16 (App Router, Node runtime), React 19, TypeScript strict, hand-written
CSS — no UI framework. Upstash Redis, Vercel Blob, and a three-rung AI ladder
(Gemini → OpenRouter → OpenAI) with per-call budgets that fail closed.

64 tests, enforced module boundaries, and every judgement call recorded in
`DECISIONS.md`.

## Try it

Open https://picksy-amber.vercel.app/s/mehndi-picksydemo and vote. Then make
your own at https://picksy-amber.vercel.app/new.
