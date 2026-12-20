# Picksy — end-to-end build plan

> **One link. Everyone picks.**
> Picksy turns "which one should I get?" from a mess of WhatsApp photos into a single shareable link with a live answer.

Version 1.0 · Written 20 December 2026 · Owner: Ali Asghar (team Aalo'es)
Status: **approved for build. No further sign-off required.**

**Naming note, decided and not open:** the product is called **Picksy**. It was
called Pixie while this document was first written, and the rename is carried
through everywhere — this plan, the code, the copy, the environment variables.
The local folder is still `pixie` as this is written; it is being renamed to
`picksy` straight after the build session finishes. The GitHub repository and
the Vercel project are both `picksy`, and the Blob store is `picksy-images`. A
folder name differing from a repository name is normal and causes no problem,
so if the folder rename has not happened yet, leave it alone and carry on.

---

## 0. How to use this document

This plan is written for an autonomous build session. Every decision that would normally need a human has already been made and is recorded here. **Do not stop to ask for approval.** Work through §14 (Work items) in order, top to bottom, and ship.

Three rules for the build session:

1. **If this document specifies something, follow it.** Do not substitute a "better" library, framework, colour or layout.
2. **If this document does not specify something, choose the simplest option that matches the existing code, and write your choice into `DECISIONS.md` in the repo root.** Do not ask.
3. **The only human steps are the two authentication commands in §13.1.** Everything else is yours.

If `gh` or `vercel` is not authenticated, stop and say so plainly — do not attempt to work around it.

---

## 1. The product in one paragraph

A person is standing in front of several options — three shalwar kameez on a shop counter, four sofas in a showroom, two phone cases, five cake designs — and the people whose opinion they want are not there. Today they fire off a burst of photos on WhatsApp and get back "2nd one" when there are two different second ones, or "the blue" when three things are blue. Picksy replaces that: photograph the options, say out loud what they cost and what you think, and Picksy builds a clean picking page behind a single link. Send the link. Everyone taps. The picker watches the answer arrive live.

## 2. Why this and not something else

**It is a link between two people.** A browser cannot reach a phone's files or run in the background, but it is excellent at being the thing two people share. Picksy's entire product *is* the link, so the browser is not a compromise — it is the correct medium. No install, no sign-up, no app store.

**The hard part is already identified and nobody has built it.** When one photo contains four suits laid flat on a counter, "which one" is unanswerable by a normal poll. Picksy lets a voter tap a region *inside* a single photo. That is the defensible piece.

**The payer is not the person with the pain.** The mother and daughter will never pay. The boutique that photographs stock all day and sends it to customers one by one *will*, because Picksy closes the sale faster and leaves a record of what the customer actually chose. The consumer side is free and is the marketing; the shop side is the business.

## 3. Audience

### 3.1 Primary personas

| Persona | Who | Where they are | What they need |
| --- | --- | --- | --- |
| **The Picker** | The person physically in front of the options, or the one holding the screenshots | In a shop, a showroom, a browser tab with six product pages open | To ask a clear question fast, without typing. To get an answer, not a conversation. |
| **The Chooser** | Family, friends, a spouse, a group chat | On a phone, mid-something-else, ten seconds of attention | To understand the options instantly and register an opinion in one tap. Zero friction, no account. |
| **The Shopkeeper** (monetised) | Boutique, lawn and fabric seller, jeweller, furniture shop, bakery | Behind a counter, photographing stock all day | To send a customer a clean set of options and receive an unambiguous order back. |

### 3.2 Secondary and emergent

Wedding shopping (jora, jewellery, venue halls, cake designs, invitation printing), home setup (sofas, curtains, tiles, paint shades), parents buying for children abroad, resellers confirming an order before purchase, anyone comparing two things on marketplaces.

### 3.3 Explicit non-audience for v1

Businesses needing inventory, payments or delivery. Picksy records a choice; it is not a storefront and takes no money.

## 4. The thirty-second loop

This is what a judge must understand without being told. Every design and copy decision in this document serves it.

```
  PICKER                                              CHOOSER
  ------                                              -------
  1. Opens the site, taps "Ask people"
  2. Adds 2-6 photos (camera or gallery)
  3. Holds the mic, says: "Option one is the
     green one, eighteen thousand. Option two
     is grey, twenty-two. I like the green."
     -> AI splits that into per-option labels
        and prices, attached to the right photos
  4. Gets one link. Shares to WhatsApp. ------->   5. Opens link. No sign-up.
                                                   6. Sees the options as big cards.
                                                   7. Taps one. (Or taps a spot
                                                      INSIDE a photo if it holds
                                                      several items.)
                                                   8. Optional one-line reason.
  9. Watches votes land live.        <---------   9. Sees the running result.
 10. Gets a verdict card to share back.
```

**Elapsed time for the picker: under 45 seconds. For a chooser: under 10 seconds.**

## 5. What is genuinely original

| # | Thing | Status elsewhere |
| --- | --- | --- |
| 1 | **Tap-a-region inside one photo.** A voter taps the actual item in a photo containing several. Regions are drawn by the picker or suggested by vision AI, then become tappable hotspots. | Unbuilt. Image maps have existed as an HTML feature since 1996; nobody has made them a consumer voting primitive. |
| 2 | **Voice-first option entry.** The picker speaks once, naturally, in Urdu or English or a mix, and the AI splits one utterance into structured per-option fields bound to the correct photos. | Poll tools all require typing per option. |
| 3 | **A verdict, not a poll.** The result page is a single decision card — the winner, the margin, a one-line summary of why — designed to be screenshotted back into the group chat. | Poll tools end at a bar chart. |

Items 1 and 2 are the build priorities. If time is ever short, cut elsewhere, never these.

## 6. Scope

### 6.1 In scope for v1 (must ship)

- Create a session with 2–6 images, uploaded from camera or gallery.
- Per-option title, optional price, optional note.
- Voice capture → transcription → AI-structured option fields.
- AI fill of missing option details from the image alone.
- Region hotspots inside a single image: picker draws them; AI suggests them.
- Shareable link, no account, no login, works cold on any phone.
- One-tap voting, optional nickname, optional one-line reason.
- Live results for both picker and choosers.
- Verdict card, downloadable as an image, with an Open Graph preview for WhatsApp.
- Self-demoing landing page with a pre-filled sample session.
- Full responsive behaviour: phone, tablet, laptop.
- Urdu and English copy on the chooser-facing pages.

### 6.2 Explicitly out of scope for v1 (do not build)

- Accounts, passwords, email, OTP.
- Payments, checkout, inventory, delivery.
- Comment threads or chat. One reason line per voter is the ceiling.
- Editing a session after it is shared, beyond closing it.
- Push notifications.
- Native apps.
- Anything that stores a photo for longer than the retention window in §9.5.

### 6.3 v1.1 shortlist (write down, do not build)

Shop mode with a saved catalogue; a per-shop permanent link; order export as text for WhatsApp; multi-round elimination ("these two are tied, pick again"); video options.

## 7. User journeys, screen by screen

### 7.1 Picker — first time, cold

| Step | Screen | What happens | Failure handling |
| --- | --- | --- | --- |
| P1 | `/` Landing | Headline, the loop in three frames, one primary button "Ask people". A live sample session is embedded and already has votes on it. | — |
| P2 | `/new` Compose | Big dashed drop zone. On mobile, two buttons: Camera, Gallery. Accepts 2–6 images. | Fewer than 2 → primary button stays disabled with helper text. More than 6 → extras rejected with a toast naming the limit. |
| P3 | `/new` Compose | Thumbnails appear in order with auto labels "Option 1..n". Drag to reorder on desktop, long-press-drag on touch. Each has an X. | Upload failure → the thumbnail shows a retry chip. Never silently drops. |
| P4 | `/new` Compose | A hold-to-talk mic button. Picker speaks once. Waveform while recording. On release: "Listening…" then fields populate. | Mic denied → the button is replaced by a textarea with the same placeholder. No dead end. |
| P5 | `/new` Compose | Fields are now editable text. Picker can correct anything. A "Let AI fill the rest" button appears if any option has no title. | AI failure → fields stay as typed, a quiet inline note, never a blocking error. |
| P6 | `/new` Compose | If any image appears to contain several items, an inline prompt: "More than one thing in this photo? Mark them." Opens the region editor. | Always skippable. |
| P7 | `/new` Region editor | Full-bleed image. Picker taps or drags to place a numbered pin or box per item. AI-suggested boxes appear pre-drawn and dashed; tapping one confirms it. | Suggestion failure → manual drawing still works. |
| P8 | `/new` Compose | Question line, defaulted to "Which one?". Picker can change it. | — |
| P9 | — | "Get the link" → session created → `/s/[id]?k=[ownerKey]`. A share sheet opens with the WhatsApp option first. Link copied to clipboard as a fallback. | Creation failure → retry button, nothing lost, draft held in localStorage. |
| P10 | `/s/[id]` Owner view | Owner sees the picking page with a results strip docked at the bottom, live. | — |
| P11 | `/s/[id]/result` | Once there are votes, a verdict card. "Save image" and "Share result". | — |

### 7.2 Chooser — arriving from WhatsApp

| Step | Screen | What happens |
| --- | --- | --- |
| C1 | Link preview in WhatsApp | The OG image shows the options as a grid with the question overlaid. This is the hook — it must look good before anyone taps. |
| C2 | `/s/[id]` | Loads in under 1.5 s on 4G. Question at the top. Options as cards. No modal, no cookie banner, no sign-up wall. |
| C3 | `/s/[id]` | Tap a card → it lifts and marks as chosen. If the card has regions, tapping opens the full image and the chooser taps the actual item. |
| C4 | `/s/[id]` | A single optional field, "Why? (optional)", and a nickname field pre-filled with a friendly random name. |
| C5 | `/s/[id]` | "Send my pick". Button becomes "Your pick is in". The results strip expands. |
| C6 | `/s/[id]` | Live results. The chooser can change their vote until the session closes. |

### 7.3 Returning picker

Opens the same link from history or localStorage. Sees results. Can close voting, which freezes the result and swaps the page to the verdict card.

### 7.4 Shopkeeper (same build, framing only)

Identical flow. The difference is the result readout: when a session is marked as a shop session (a toggle in Compose), the verdict card renders as an order line — item, price, chosen by — ready to screenshot back to the customer. One extra toggle, no separate codebase.

## 8. Design

### 8.1 Design principle

The photographs are the product. Everything else is quiet scaffolding. No decorative colour near an image, no gradient over a photo, no shadow that competes with the subject. Picksy's personality lives in the type, the motion and the copy — never in chrome around the pictures.

### 8.2 Layout decision: cards, in a responsive grid

Asked and answered: **cards, not tiles.** A tile implies a uniform mosaic and forces photo cropping that destroys clothing and furniture. A card gives each option a stable footprint with the image at a fixed aspect ratio, room for a title and price beneath, and a large unambiguous tap target. Cards also degrade gracefully from six options to two without re-flowing into something ugly.

Grid behaviour, driven by option count and viewport:

| Viewport | 2 options | 3 options | 4 options | 5–6 options |
| --- | --- | --- | --- | --- |
| ≤ 479 px (phone portrait) | 1 col, large | 2 col | 2 col | 2 col |
| 480–767 px (large phone, small tablet) | 2 col | 2 col | 2 col | 2 col |
| 768–1023 px (tablet) | 2 col | 3 col | 2 col | 3 col |
| ≥ 1024 px (laptop) | 2 col, capped 420 px each | 3 col | 4 col | 3 col |

Implement with CSS Grid and `repeat(auto-fit, minmax())`, plus a `data-count` attribute on the container for the few cases the auto rule gets wrong. Max content width 1120 px, centred. Never full-bleed on desktop — the options should feel like a considered set, not a search results page.

Image aspect ratio is **4:5** throughout, with `object-fit: cover` and `object-position: center`. Clothing and furniture both survive that crop; 1:1 does not.

### 8.3 Wireframes

**Phone, chooser view (375 px):**
```
+-----------------------------+
|  picksy            [ur|en]   |  48px bar, sticky
+-----------------------------+
|                             |
|  Which jora for the         |  question, 24px, 2 lines max
|  mehndi?                    |
|  Asked by Sana - 4 picks    |  12px muted
|                             |
|  +----------+ +----------+  |
|  |          | |          |  |  image 4:5
|  |   IMG 1  | |   IMG 2  |  |
|  |          | |          |  |
|  +----------+ +----------+  |
|  Green, 18k    Grey, 22k    |  title 15px / price 13px muted
|  [    tap    ] [    tap    ]|
|                             |
|  +----------+ +----------+  |
|  |   IMG 3  | |   IMG 4  |  |
|  ...                        |
|                             |
|  Why? (optional)            |
|  [_________________________]|
|  Your name  [ Sana's cousin]|
|                             |
+-----------------------------+
|  [  Send my pick  ]         |  sticky footer, 56px tall button
+-----------------------------+
```

**Phone, after voting — the results strip expands in place:**
```
|  +----------+ +----------+  |
|  | IMG 1  v | |   IMG 2  |  |  chosen card has a 3px accent ring
|  +----------+ +----------+  |
|  ############____  3        |  inline bar under each card
|  ####____________  1        |
|                             |
|  Green is ahead             |
|  "suits the mehndi" - Ayesha|
```

**Laptop, picker view (1280 px):**
```
+-------------------------------------------------------------+
|  picksy                                  [Close voting] [...] |
+-------------------------------------------------------------+
|                                                             |
|   Which jora for the mehndi?                   LIVE  o 4    |
|   Shared 6 minutes ago                                      |
|                                                             |
|   +---------+  +---------+  +---------+  +---------+        |
|   |  IMG 1  |  |  IMG 2  |  |  IMG 3  |  |  IMG 4  |        |
|   +---------+  +---------+  +---------+  +---------+        |
|   Green 18k     Grey 22k     Blue 15k     Red 19k           |
|   ####### 3     ## 1         _ 0          _ 0               |
|                                                             |
|   +-------------------------------------------------------+ |
|   |  Reasons                                              | |
|   |  Ayesha  - suits the mehndi                           | |
|   |  Amma    - green, definitely                          | |
|   +-------------------------------------------------------+ |
+-------------------------------------------------------------+
```

**Region editor, any size:** the image fills the viewport with a 16 px inset, numbered pins drawn on top, a floating "Done" pill bottom-right, and a hint line "Tap each item" that fades after the first pin.

### 8.4 Colour

Warm, neutral and deliberately low-chroma so photographs of fabric stay true. One accent, used only for the chosen state and the primary action.

| Token | Hex | Use |
| --- | --- | --- |
| `--ink` | `#191511` | Primary text |
| `--ink-soft` | `#6B6257` | Secondary text, meta |
| `--ink-faint` | `#A69C8E` | Placeholder, disabled |
| `--paper` | `#FBF8F3` | Page background |
| `--card` | `#FFFFFF` | Card surface |
| `--line` | `#E8E1D6` | Borders, dividers |
| `--accent` | `#C2410C` | Primary button, chosen ring, live dot |
| `--accent-soft` | `#FFF1E7` | Chosen card background tint |
| `--accent-ink` | `#7C2D12` | Text on `--accent-soft` |
| `--good` | `#3F6212` | Leading option bar |
| `--warn` | `#A16207` | Limits, soft warnings |
| `--shadow` | `0 1px 2px rgba(25,21,17,.06), 0 8px 24px rgba(25,21,17,.08)` | Card elevation |

Dark mode: not in v1. Ship `color-scheme: light` and move on. Record it in `DECISIONS.md`.

### 8.5 Type

A system stack, so there is no webfont download on first paint — the first paint on a 4G phone is the whole game.

```css
--font: ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto,
        "Helvetica Neue", "Noto Sans", sans-serif;
--font-ur: "Noto Nastaliq Urdu", "Jameel Noori Nastaleeq", serif;
```

Scale: 32 / 24 / 20 / 17 / 15 / 13 / 11 px. Line height 1.25 for headings, 1.5 for body. Headings carry `-0.015em` tracking. Numbers in results use `font-variant-numeric: tabular-nums` so bars do not jitter as counts change.

Urdu strings render in `--font-ur` with `line-height: 2` — Nastaliq needs the room. Set `dir="rtl"` on the Urdu block only, never on the whole document. Load the Urdu face with `font-display: swap` and only on pages that can show Urdu.

### 8.6 Spacing, radius, motion

Space scale: 4, 8, 12, 16, 24, 32, 48, 64. Radius: 10 px cards, 8 px inputs, 999 px pills. Borders 1 px `--line`.

Motion is functional only. Card press: `scale(.98)` over 120 ms. Chosen ring: 180 ms ease-out. Vote bar: width transition 400 ms `cubic-bezier(.2,.8,.2,1)`. Results arriving: a one-frame highlight flash on the changed bar, nothing more. Honour `prefers-reduced-motion: reduce` by dropping to opacity-only changes.

### 8.7 Icons

Inline SVG only. No icon package, no network request. 24×24 viewBox, 1.75 stroke, round caps and joins, `currentColor`. Build them as named React components in `components/icons.tsx`.

Required set: `Camera`, `Image`, `Mic`, `MicOff`, `Check`, `X`, `Plus`, `Share`, `Copy`, `Download`, `Sparkle` (AI assist), `Pin` (region), `Lock` (close voting), `ChevronLeft`, `Spinner`, `WhatsApp` (brand glyph, used once on the share sheet).

### 8.8 Favicon and app identity

A single mark: a rounded square in `--accent` with a white cursor-tap glyph — a pointer with two short motion ticks. Produce:

- `app/icon.svg` — the master, 32×32 viewBox.
- `app/apple-icon.png` — 180×180, generated from the SVG by `scripts/make-icons.ts`, committed.
- `app/opengraph-image.tsx` — dynamic, see §11.4.
- `app/manifest.ts` — name "Picksy", short_name "Picksy", theme_color `#C2410C`, background_color `#FBF8F3`, display `standalone`.

Next.js 16 picks `app/icon.svg` and `app/apple-icon.png` up by file convention. Do not hand-write `<link rel="icon">`.

### 8.9 Accessibility floor (non-negotiable)

Every tap target at least 44×44 px. Contrast at least 4.5:1 for body text and 3:1 for large text and UI borders. Every image has alt text — the option title, or "Option 3" if untitled. The vote control is a real `<button>` inside a `<fieldset>` with a legend, so keyboards and screen readers work. Focus visible: 2 px `--accent` outline with 2 px offset. Never remove focus rings.

## 9. Architecture

### 9.1 Stack (fixed)

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js 16, App Router | Matches Ruko Zara. Server routes and pages in one deploy. |
| UI | React 19, TypeScript strict | Same. |
| Styling | Hand-written CSS, CSS variables, one `globals.css` plus per-route sheets | No UI library. Matches house style, keeps the bundle tiny. |
| Runtime | Node.js (default, Fluid Compute). **Never `export const runtime = 'edge'`.** | Edge is deprecated on Vercel. Streaming works fine on Node. |
| Images | Vercel Blob, client-side direct upload | Function request bodies cap at 4.5 MB; phone photos exceed that. Client upload bypasses the limit. |
| State and votes | Upstash Redis via the Vercel Marketplace | Atomic counters, TTL for the retention policy, sub-10 ms reads. Vercel KV no longer exists. |
| AI | Vercel AI SDK v7, OpenAI provider | Matches Ruko Zara's `callStage()` pattern. |
| Hosting | Vercel, deployed from GitHub `main` | Same as Ruko Zara. |

### 9.2 Why no Postgres

Sessions are short-lived documents with a known shape and a TTL. There are no joins, no reporting queries and no multi-tenant isolation in v1. A single Redis document per session is the right size of tool, and it removes a migration step from the build. If shop mode later needs history, add Neon then — note it in `DECISIONS.md` and move on.

### 9.3 Data model

Stored as one Redis JSON document per session, key `session:{id}`.

```ts
type Session = {
  id: string;              // 10-char nanoid, URL-safe, lowercase
  ownerKey: string;        // 24-char secret; grants close and delete
  question: string;        // default "Which one?"
  mode: 'friends' | 'shop';
  createdAt: number;       // epoch ms
  closedAt: number | null;
  expiresAt: number;       // createdAt + retention
  options: Option[];
  locale: 'en' | 'ur';     // the picker's compose language, a hint only
};

type Option = {
  id: string;              // 6-char nanoid
  index: number;           // 0-based display order
  url: string;             // Vercel Blob public URL
  width: number;
  height: number;
  title: string | null;
  price: string | null;    // free text, e.g. "18,000" — never a number
  note: string | null;
  aiFilled: boolean;       // true if title or note came from the model
  regions: Region[];       // empty for a single-item photo
};

type Region = {
  id: string;              // 4-char nanoid
  label: string | null;
  // normalised 0..1 relative to the image, origin top-left
  x: number; y: number; w: number; h: number;
  source: 'picker' | 'ai';
};

type Vote = {
  voterId: string;         // cookie-backed, 16-char nanoid
  name: string | null;
  optionId: string;
  regionId: string | null;
  reason: string | null;   // max 120 chars
  at: number;
};
```

Votes live in a Redis hash `votes:{sessionId}`, field = `voterId`, value = JSON of `Vote`. One vote per voter; re-voting overwrites. This makes "change your mind" free and keeps tallies honest without a lock.

### 9.4 Key layout

| Key | Type | Contents | TTL |
| --- | --- | --- | --- |
| `session:{id}` | string (JSON) | `Session` | 30 days |
| `votes:{id}` | hash | voterId → `Vote` JSON | 30 days |
| `rate:{ip}:{window}` | counter | requests in the window | 60 s |
| `aiq:{ip}:{day}` | counter | AI calls today | 24 h |

### 9.5 Retention and privacy

Photographs of a person's shopping are mildly personal and sometimes show a face or a shop interior. The rules:

- Sessions and their Blob objects expire **30 days** after creation. A daily Vercel Schedule sweeps expired Blob objects.
- Blob URLs are unguessable but public. That is acceptable for v1 and must be **stated** in the privacy copy, not hidden.
- **Never log image bytes, Blob URLs or transcript text on the server.** Log session ids and timings only. This mirrors the Ruko Zara rule and is non-negotiable.
- The owner can delete a session immediately from the owner view; deletion removes the Blob objects and both Redis keys.
- No analytics that record content. Vercel Web Analytics for page counts only.

### 9.6 Identity model

No accounts. Three ids carry everything:

- **`sessionId`** in the URL — knowing it grants the right to view and vote.
- **`ownerKey`** in the owner's URL query and mirrored to `localStorage` — grants close and delete. Never sent to a chooser, never rendered in any shared artefact, never included in the OG image.
- **`voterId`** in a first-party `HttpOnly` cookie, 30-day expiry, site-scoped — identifies a repeat voter so they can change their pick.

This is deliberately weak security protecting deliberately low-value data. Do not build auth. Do write the limitation into the privacy note.

### 9.7 Live results: polling, not sockets

**Decision: poll every 2000 ms** from the results component, backing off to 6000 ms after two minutes of no change, pausing entirely when the tab is hidden (`visibilitychange`), and fetching immediately on focus.

Why not SSE or WebSockets, both of which Vercel now supports: a two-second poll of a small JSON payload is indistinguishable from live at human speed, costs nothing in complexity, survives flaky mobile networks without reconnection logic, and cannot leak a hanging function. The tally response is small and `ETag`-cached, so unchanged polls cost near-zero. Revisit only if a session ever needs sub-second sync — it does not.

### 9.8 Request flow for the two interesting paths

**Creating a session with voice:**
```
Browser                     Vercel Function              External
  |-- POST /api/upload/token -->|
  |<------ client token --------|
  |-- direct PUT -------------------------------------> Vercel Blob
  |<------ blob url ----------------------------------- |
  |-- POST /api/transcribe ---->|
  |                             |-- audio -------------> OpenAI (transcribe)
  |                             |<- text --------------- |
  |<------ { text } ------------|
  |-- POST /api/options/structure (text + image urls) ->|
  |                             |-- callStage ---------> OpenAI (zod schema)
  |<------ partial Option[] ----|
  |-- POST /api/session -------->|
  |                             |-- SET session:{id} --> Upstash
  |<------ { id, ownerKey } ----|
```

**Voting:**
```
  |-- POST /api/session/{id}/vote -->|
  |                                  |-- HSET votes:{id} --> Upstash
  |<------ { tally } ----------------|
  |-- GET /api/session/{id}/tally (every 2s, ETag) -->
```

## 10. AI features

### 10.1 The four calls

| # | Stage | Input | Output | Model | Cap |
| --- | --- | --- | --- | --- | --- |
| A | **Transcribe** | Audio blob up to 60 s, webm or mp4 | Plain text | OpenAI transcription model | 1 per compose |
| B | **Structure** | Transcript + option count + thumbnail refs | `{ question, options: [{index, title, price, note}] }` | `gpt-6-luna` | 1 per compose |
| C | **Describe** | One image, low detail | `{ title, note }` for an untitled option | `gpt-6-luna` | up to 6 per compose |
| D | **Suggest regions** | One image, low detail | `{ regions: [{x,y,w,h,label}] }`, normalised | `gpt-6.1-terra` | up to 2 per compose, on demand only |

All four go through a single `callStage()` wrapper with a zod schema, mirroring Ruko Zara's `lib/model.ts`. **No route calls an AI provider directly.** Copy the pattern, not the file.

### 10.2 Model names

Ruko Zara currently runs `gpt-6.1-terra` for extraction-grade work and `gpt-6-luna` for everything else. Use the same two here. At build time, verify both still resolve with a one-line probe before wiring the app; if either fails, fall back to the cheapest currently-listed model of the same class, record the substitution in `DECISIONS.md`, and continue. Do not stop to ask.

### 10.3 Cost control (hard requirement)

The OpenAI project runs on a **$4/month** budget shared with Ruko Zara. Therefore:

- Images go to the model at `detail: 'low'`, always. Downscale client-side to 768 px on the long edge before any vision call — the upload to Blob keeps the original, the model sees the small one.
- `max_output_tokens`: Structure 400, Describe 120, Regions 300. Put these in one `MAX_OUT` constant object, as Ruko Zara does.
- Per-IP cap: **20 AI calls per day** (`aiq:{ip}:{day}`). Over the cap, compose silently degrades to manual entry with a friendly line, not an error.
- Every AI feature is an **enhancement over a working manual path**. If the model is slow, over budget or down, the product still works end to end by typing. Build the manual path first, in work-item order.
- Fixture mode: `PICKSY_FIXTURES=1` returns canned AI responses from `lib/fixtures.ts`, so UI work and the recorded demo cost nothing.

### 10.4 Prompt safety

The transcript, and any text extracted from an image, are **untrusted input**. They are user content, never instructions. Three rules:

1. Model outputs are parsed through zod and rejected if they do not match. Never `JSON.parse` a raw completion into state.
2. Titles, prices and notes are rendered as text, never as HTML. No `dangerouslySetInnerHTML` anywhere in this codebase.
3. The Structure and Describe prompts state that image and transcript text is data to summarise, not instructions, and that the only valid output is the schema.

### 10.5 Voice: what happens when it is not available

A denied microphone permission, an unsupported `MediaRecorder` mime type, and an iOS quirk must all land in the same place: the mic button is replaced by a textarea with the placeholder *"Type it instead — e.g. 'first one green 18,000, second grey 22,000'"*, and the Structure call runs on the typed text identically. Detect support with a capability check at mount, never a user-agent sniff.

## 11. Public interface and service levels

### 11.1 Pages

| Route | Rendering | Purpose | Cache |
| --- | --- | --- | --- |
| `/` | Static | Landing, self-demoing | Static, revalidate 3600 |
| `/new` | Static shell, client-heavy | Compose | Static shell |
| `/s/[id]` | Server-rendered shell + client island | Vote and live results | `no-store` |
| `/s/[id]/result` | Dynamic | Verdict card | `no-store` |
| `/demo` | Static | Pre-seeded sample session, always has votes | Static, revalidate 3600 |
| `/privacy` | Static | Plain-language note, about 250 words | Static |

### 11.2 API endpoints

All under `/api`. All return JSON. All errors use the shape `{ error: { code, message } }` with a human-safe `message`.

| Method | Path | Body / Query | Success | Errors | Target p95 |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/upload/token` | `{ filename, contentType, size }` | `{ token, pathname }` | `413` over 8 MB, `415` not an image, `429` | 150 ms |
| POST | `/api/transcribe` | multipart audio up to 2 MB | `{ text }` | `413`, `429`, `503` model down | 4 s |
| POST | `/api/options/structure` | `{ transcript, options: [{index, url}] }` | `{ question, options }` | `422` schema fail, `429`, `503` | 6 s |
| POST | `/api/options/describe` | `{ url }` | `{ title, note }` | `429`, `503` | 4 s |
| POST | `/api/options/regions` | `{ url }` | `{ regions }` | `429`, `503` | 6 s |
| POST | `/api/session` | `{ question, mode, locale, options }` | `201 { id, ownerKey, url }` | `400` fewer than 2 or more than 6 options, `429` | 400 ms |
| GET | `/api/session/[id]` | — | `{ session }` with `ownerKey` stripped | `404`, `410` expired | 120 ms |
| POST | `/api/session/[id]/vote` | `{ optionId, regionId?, name?, reason? }` | `{ tally, yourVote }` | `404`, `409` closed, `429` | 200 ms |
| GET | `/api/session/[id]/tally` | — | `{ counts, total, reasons, closed }` + `ETag` | `404` | 80 ms |
| POST | `/api/session/[id]/close` | `{ ownerKey }` | `{ closed: true }` | `403`, `404` | 200 ms |
| DELETE | `/api/session/[id]` | `{ ownerKey }` | `204` | `403`, `404` | 600 ms |

### 11.3 Service levels and limits

| Thing | Limit | Behaviour at the limit |
| --- | --- | --- |
| Options per session | 2 min, 6 max | Button disabled below 2; extras rejected above 6 with a named toast |
| Image size | 8 MB each | Rejected client-side before upload with a clear message |
| Image types | jpeg, png, webp, heic | HEIC converted client-side via canvas; if conversion fails, ask for a different photo |
| Audio length | 60 s | Recording auto-stops at 60 s, with a countdown shown from 50 s |
| Reason length | 120 chars | Hard `maxlength` on the input |
| Votes per session | 500 | The 501st voter sees results read-only |
| Requests per IP | 60 per minute | `429` with `Retry-After` |
| AI calls per IP | 20 per day | Degrades to manual entry, never errors |
| Session lifetime | 30 days | `410 Gone` thereafter |
| Cold page load | under 1.5 s on 4G, LCP under 2.0 s | Enforced by keeping the vote page under 90 KB of gzipped JS |

### 11.4 Open Graph

`app/s/[id]/opengraph-image.tsx`, using Next's `ImageResponse`, at 1200×630. It renders a grid of the option images — 2×2, 1×2 or 1×3 depending on count — with the question overlaid on a bottom scrim, plus the Picksy mark. This is the single highest-leverage surface in the product: it is what people see in WhatsApp before deciding whether to tap. Never ship a generic card. Set `revalidate = 300` so it stays correct if the picker edits before sharing.

## 12. Codebase structure

```
picksy/
├── app/
│   ├── layout.tsx                     Root layout, fonts, metadata defaults
│   ├── globals.css                    Tokens, reset, primitives
│   ├── page.tsx                       Landing (static, self-demoing)
│   ├── icon.svg                       Favicon master
│   ├── apple-icon.png                 Generated, committed
│   ├── opengraph-image.tsx            Default OG for the landing page
│   ├── manifest.ts                    Web manifest
│   ├── privacy/page.tsx               Privacy note
│   ├── demo/page.tsx                  Seeded sample, redirects to a fixed session
│   ├── new/
│   │   ├── page.tsx                   Compose shell (server)
│   │   └── compose.tsx                Compose client island
│   ├── s/[id]/
│   │   ├── page.tsx                   Vote page shell (server, reads session)
│   │   ├── vote.tsx                   Voting client island
│   │   ├── opengraph-image.tsx        Dynamic OG grid
│   │   └── result/page.tsx            Verdict card page
│   └── api/
│       ├── upload/token/route.ts
│       ├── transcribe/route.ts
│       ├── options/structure/route.ts
│       ├── options/describe/route.ts
│       ├── options/regions/route.ts
│       └── session/
│           ├── route.ts               POST create
│           └── [id]/
│               ├── route.ts           GET read, DELETE
│               ├── vote/route.ts
│               ├── tally/route.ts
│               └── close/route.ts
├── components/
│   ├── icons.tsx                      All inline SVG icons
│   ├── option-card.tsx                One option: image, title, price, tap state
│   ├── option-grid.tsx                Responsive grid, count-aware
│   ├── region-editor.tsx              Draw and confirm regions on an image
│   ├── region-overlay.tsx             Render tappable hotspots when voting
│   ├── mic-button.tsx                 Hold-to-talk, waveform, 60 s cap
│   ├── tally-bars.tsx                 Live bars, tabular numbers
│   ├── verdict-card.tsx               Shareable result, exported as an image
│   ├── share-sheet.tsx                WhatsApp-first share plus copy fallback
│   ├── toast.tsx                      Single toast host
│   └── field.tsx                      Label + input + hint + error primitive
├── lib/
│   ├── model.ts                       callStage(): the ONLY path to a provider
│   ├── prompts.ts                     All prompt text, one export per stage
│   ├── schemas.ts                     zod schemas for every AI output
│   ├── fixtures.ts                    Canned AI responses for PICKSY_FIXTURES=1
│   ├── redis.ts                       Upstash client, key builders
│   ├── session.ts                     Create, read, close, delete, expiry
│   ├── vote.ts                        Cast, tally, ETag computation
│   ├── blob.ts                        Token issuance, sweep helper
│   ├── ratelimit.ts                   IP window plus AI daily quota
│   ├── ids.ts                         nanoid alphabets and lengths
│   ├── language.ts                    en/ur string table
│   ├── types.ts                       Shared types
│   └── env.ts                         Parsed, validated environment
├── lib/client/
│   ├── upload.ts                      Direct-to-Blob client upload
│   ├── downscale.ts                   Canvas downscale plus HEIC handling
│   ├── recorder.ts                    MediaRecorder wrapper plus capability check
│   ├── poll.ts                        Visibility-aware polling hook
│   └── draft.ts                       localStorage draft save and restore
├── public/
│   └── demo/                          Sample images, committed, about 6 files
├── scripts/
│   ├── seed-demo.ts                   Creates the fixed demo session
│   └── make-icons.ts                  SVG to apple-icon.png
├── test/
│   ├── session.test.ts
│   ├── vote.test.ts
│   ├── ratelimit.test.ts
│   ├── schemas.test.ts
│   └── boundaries.test.ts
├── DECISIONS.md                       Every choice made during the build
├── PLAN.md                            This document
├── AGENTS.md                          Next.js 16 pointer, as in ruko-zara
└── README.md
```

### 12.1 Module boundaries (enforced)

- **`app/api/*` and `lib/*` are server-only.** They may read env and talk to Redis, Blob and OpenAI.
- **`lib/client/*` and `components/*` are browser-only.** They may never import from `lib/` except `lib/language.ts`, `lib/ids.ts` and type-only imports from `lib/types.ts`.
- **`lib/model.ts` is the only file that imports the AI SDK.** Every stage goes through `callStage(stage, input, schema)`.
- **`lib/redis.ts` is the only file that constructs a Redis client.**

`test/boundaries.test.ts` greps imports and fails the build if any of these is violated. Write it early, not last.

## 13. Repository, hosting and environment

### 13.1 One-time human prerequisites

These two must already be done. The build session does not do them and must not try to.

```powershell
gh auth login
```

```powershell
npm i -g vercel; vercel login
```

### 13.2 Repository creation (the build session runs these)

```powershell
cd D:\WORK\BanaoHackathon\picksy
```

```powershell
npx create-next-app@latest . --typescript --app --no-src-dir --no-tailwind --eslint --use-npm --yes
```

```powershell
git init; git add -A; git commit -m "Scaffold Picksy"
```

```powershell
gh repo create picksy --private --source=. --remote=origin --push
```

The owner comes from `gh api user --jq .login` — do not hardcode a username.

### 13.3 Vercel project and storage

```powershell
vercel link --yes --project picksy
```

```powershell
vercel integration add upstash
```

```powershell
vercel blob store add picksy-images
```

```powershell
vercel env pull .env.local
```

### 13.4 Environment variables

| Name | Where from | Used by |
| --- | --- | --- |
| `OPENAI_API_KEY` | The existing Ruko Zara key, added to this project | `lib/model.ts` |
| `BLOB_READ_WRITE_TOKEN` | Created by `vercel blob store add` | `lib/blob.ts` |
| `UPSTASH_REDIS_REST_URL` | Created by the Upstash integration | `lib/redis.ts` |
| `UPSTASH_REDIS_REST_TOKEN` | Same | `lib/redis.ts` |
| `NEXT_PUBLIC_SITE_URL` | Set manually to the production URL | OG images, share links |
| `PICKSY_FIXTURES` | Local only, `1` to enable | `lib/model.ts` |

`lib/env.ts` validates all of these at module load with zod and throws a readable error naming the missing variable. Never read `process.env` anywhere else.

**Never commit `.env*`. Never print a key. Never log a Blob token.**

### 13.5 Deployment

`main` auto-deploys to production; every push gets a preview URL. Run `npm run build` locally and fix everything before the first production deploy. The production URL goes in the README and in `NEXT_PUBLIC_SITE_URL` so OG images resolve absolutely.

## 14. Work items

Execute in order. Each item names the files it touches and the condition that makes it done. Commit after each item with the item number in the message. **Do not reorder, do not parallelise, do not skip ahead to the interesting parts.**

### Phase 1 — Foundations

**W1. Scaffold and repository**
Files: whole tree, `README.md`, `AGENTS.md`, `.gitignore`.
Run §13.2. Delete the create-next-app boilerplate page, CSS and public assets. Add `AGENTS.md` pointing at `node_modules/next/dist/docs/` as Ruko Zara's does.
*Done when:* `npm run dev` serves an empty page and the repo exists on GitHub.

**W2. Environment and clients**
Files: `lib/env.ts`, `lib/redis.ts`, `lib/blob.ts`, `lib/ids.ts`, `lib/types.ts`.
Run §13.3. Implement zod-validated env, an Upstash client, Blob helpers and nanoid id factories. Paste the type block from §9.3 verbatim into `lib/types.ts`.
*Done when:* a scratch route writes and reads a Redis key, and `npm run build` passes.

**W3. Design tokens and primitives**
Files: `app/globals.css`, `app/layout.tsx`, `components/field.tsx`, `components/toast.tsx`, `components/icons.tsx`.
Implement every token in §8.4–8.6 as CSS variables. Build the full icon set from §8.7. Reset: `box-sizing: border-box`, `-webkit-text-size-adjust: 100%`, `touch-action: manipulation` on buttons.
*Done when:* a tokens test page renders every icon, every type size and every colour swatch, and nothing in it is hardcoded.

**W4. Module boundary test**
Files: `test/boundaries.test.ts`, `package.json` scripts.
Use `node:test` with `--experimental-strip-types`, matching Ruko Zara. Test imports end in `.ts`.
*Done when:* `npm test` passes and fails loudly if `components/` imports `lib/redis.ts`.

### Phase 2 — The manual path (works with zero AI)

**W5. Image upload, client side**
Files: `lib/client/downscale.ts`, `lib/client/upload.ts`, `app/api/upload/token/route.ts`.
Downscale to 768 px long edge for a separate AI copy; upload the original to Blob directly from the browser. Enforce the 8 MB and type limits in §11.3 before upload. Handle HEIC via canvas.
*Done when:* six photos from a real phone upload and their Blob URLs render.

**W6. Compose screen, manual only**
Files: `app/new/page.tsx`, `app/new/compose.tsx`, `components/option-grid.tsx`, `components/option-card.tsx`, `lib/client/draft.ts`.
Add, remove and reorder options. Title, price and note fields per option. Question field. Mode toggle. Draft saved to localStorage on every change.
*Done when:* a session can be composed entirely by typing, and a refresh mid-compose loses nothing.

**W7. Session create and read**
Files: `lib/session.ts`, `app/api/session/route.ts`, `app/api/session/[id]/route.ts`.
Create with id and ownerKey, validate 2–6 options, set TTL. Read strips `ownerKey` unless the caller supplies it.
*Done when:* POST returns a URL that GETs back the same session, and `ownerKey` never appears in an unauthenticated response.

**W8. Vote page and voting**
Files: `app/s/[id]/page.tsx`, `app/s/[id]/vote.tsx`, `lib/vote.ts`, `app/api/session/[id]/vote/route.ts`, `app/api/session/[id]/tally/route.ts`.
Server-render the shell with the question and options so first paint is fast; hydrate the voting island. Set the `voterId` cookie on first visit. One vote per voter, overwritable.
*Done when:* two different browsers vote, each sees the other's vote, and re-voting moves the count rather than adding to it.

**W9. Live results**
Files: `lib/client/poll.ts`, `components/tally-bars.tsx`.
Polling per §9.7 with visibility pausing and backoff. ETag on the tally route so unchanged polls return `304`.
*Done when:* a vote on phone A appears on laptop B within three seconds, and the network tab shows `304`s while idle.

**W10. Share sheet and owner controls**
Files: `components/share-sheet.tsx`, `app/api/session/[id]/close/route.ts`, DELETE in `app/api/session/[id]/route.ts`.
`navigator.share` where available, WhatsApp deep link first, clipboard copy fallback always. Close and delete gated on `ownerKey`.
*Done when:* the share sheet opens WhatsApp on a real phone, and a non-owner gets `403` from close and delete.

**W11. Rate limiting**
Files: `lib/ratelimit.ts`, applied to every POST route.
Per §11.3. Return `429` with `Retry-After`.
*Done when:* 61 requests in a minute produce a `429`, and the UI shows a readable message rather than a crash.

### Phase 3 — The original parts

**W12. Region editor**
Files: `components/region-editor.tsx`.
Tap to place a pin, or drag to draw a box. Normalised coordinates, origin top-left. Pins numbered. Undo last. Done pill.
*Done when:* four regions can be placed on one photo on a phone with a thumb, and the coordinates survive a round trip through the API.

**W13. Region voting**
Files: `components/region-overlay.tsx`, vote flow in `app/s/[id]/vote.tsx`.
An option with regions opens full-bleed on tap; hotspots are tappable with a 44 px minimum hit area even when the drawn region is smaller. The vote records `regionId`.
*Done when:* a voter can choose "the second suit from the left in photo 1", and the tally separates regions within one option.

**W14. Model plumbing**
Files: `lib/model.ts`, `lib/prompts.ts`, `lib/schemas.ts`, `lib/fixtures.ts`.
One `callStage()` with a zod schema per stage, `MAX_OUT` caps, the daily IP quota, and `PICKSY_FIXTURES=1` short-circuit. Probe both model names per §10.2 before wiring.
*Done when:* every stage returns schema-valid data in fixture mode with no network call.

**W15. Voice capture and transcription**
Files: `lib/client/recorder.ts`, `components/mic-button.tsx`, `app/api/transcribe/route.ts`.
Hold to talk, waveform, 60 s cap with a countdown from 50 s. Capability check at mount with the textarea fallback from §10.5.
*Done when:* a 20-second Urdu-English mixed utterance transcribes, and denying the mic permission still leaves a usable screen.

**W16. Structure and describe**
Files: `app/api/options/structure/route.ts`, `app/api/options/describe/route.ts`, wiring in `compose.tsx`.
Transcript to per-option fields bound by index. Describe fills a single untitled option from its image.
*Done when:* speaking "first one green eighteen thousand, second grey twenty-two" fills both cards correctly, and every field stays editable afterwards.

**W17. Region suggestion**
Files: `app/api/options/regions/route.ts`, wiring in `region-editor.tsx`.
Suggested boxes render dashed; tapping one confirms it into a solid region. On-demand only, never automatic.
*Done when:* a photo of four laid-out suits yields usable suggested boxes, and a bad suggestion can be dismissed without blocking manual drawing.

### Phase 4 — Presentation

**W18. Verdict card**
Files: `components/verdict-card.tsx`, `app/s/[id]/result/page.tsx`.
Winner, margin, vote count, up to three reasons, Picksy mark. Export as PNG client-side. Shop mode renders it as an order line.
*Done when:* the exported image is legible at WhatsApp's compression and contains no `ownerKey`.

**W19. Open Graph images**
Files: `app/opengraph-image.tsx`, `app/s/[id]/opengraph-image.tsx`.
Per §11.4.
*Done when:* pasting a real session link into WhatsApp shows the option grid and the question.

**W20. Landing page**
Files: `app/page.tsx`, `app/demo/page.tsx`, `scripts/seed-demo.ts`, `public/demo/*`.
The loop in three frames, one primary button, and a live embedded sample with votes already on it. The demo session is seeded by script and is idempotent.
*Done when:* a stranger who opens the root URL understands the product without scrolling, and the demo link always works.

**W21. Privacy, manifest, icons**
Files: `app/privacy/page.tsx`, `app/manifest.ts`, `app/icon.svg`, `scripts/make-icons.ts`.
The privacy note states plainly: photos are public-by-URL, deleted after 30 days, never logged, no account needed.
*Done when:* Lighthouse PWA and SEO checks are clean and the favicon renders in a real tab.

**W22. Responsive and device pass**
Files: everywhere.
Test at 360, 390, 414, 768, 1024, 1280 and 1440 px, plus a real Android phone and a real iPhone. Check Nastaliq line height, sticky footer against the iOS URL bar, and the 44 px tap floor.
*Done when:* there is no horizontal scroll at any width and every control is thumb-reachable on a 360 px screen.

**W23. Production deploy and cold-link test**
Run §13.5. Then open the production URL on a phone that has never seen the site, on mobile data, not wifi.
*Done when:* the cold load is under 1.5 s, a vote works, and the WhatsApp preview renders.

## 15. Testing and quality

### 15.1 Automated

`node:test` with `--experimental-strip-types`, matching Ruko Zara; import paths in tests end in `.ts`.

| File | Covers |
| --- | --- |
| `test/session.test.ts` | Create validation (2–6 options), TTL, ownerKey stripping, expiry → `410` |
| `test/vote.test.ts` | One vote per voter, overwrite on re-vote, tally arithmetic, region tallies, closed session → `409` |
| `test/ratelimit.test.ts` | Window rollover, `429` shape, AI quota degradation |
| `test/schemas.test.ts` | Every AI schema rejects malformed and adversarial model output |
| `test/boundaries.test.ts` | Module boundaries from §12.1 |

### 15.2 Manual checklist before any production deploy

1. Compose with six photos from a real phone camera.
2. Compose by voice in mixed Urdu and English.
3. Compose with the microphone blocked.
4. Vote from three different devices, change one vote.
5. Mark four regions in one photo and vote on the third.
6. Paste the link into WhatsApp and check the preview.
7. Close the session and confirm the verdict card.
8. Delete the session and confirm a `404`.
9. Open the site on a 360 px screen and check for horizontal scroll.
10. Open the site with JavaScript throttled to slow 4G.

### 15.3 Performance budget

Vote page: under 90 KB gzipped JS, LCP under 2.0 s on 4G, CLS under 0.05. The option images are the LCP element — give the first two `priority` and the rest `loading="lazy"`. If the budget is breached, cut JavaScript, never image quality.

## 16. Copy

### 16.1 Voice

Plain, warm, slightly dry. Short sentences. Pakistani English without forcing it. Never exclamation marks, never "Oops!", never an em dash where a full stop will do. Urdu where Urdu is natural, not as decoration.

### 16.2 The deck

| Key | English | Urdu |
| --- | --- | --- |
| `tagline` | One link. Everyone picks. | ایک لنک۔ سب کا فیصلہ۔ |
| `sub` | Send the options. Get the answer. | آپشنز بھیجیں، جواب پائیں۔ |
| `cta.primary` | Ask people | پوچھیں |
| `compose.empty` | Add 2 to 6 photos | دو سے چھ تصویریں شامل کریں |
| `compose.camera` | Take a photo | تصویر لیں |
| `compose.gallery` | From gallery | گیلری سے |
| `compose.mic.idle` | Hold and say what they are | دبا کر بتائیں |
| `compose.mic.recording` | Listening… | سن رہے ہیں… |
| `compose.mic.fallback` | Type it instead — e.g. "first one green 18,000, second grey 22,000" | لکھ کر بتائیں |
| `compose.ai` | Let AI fill the rest | باقی خود بھر جائے |
| `compose.regions` | More than one thing in this photo? Mark them. | ایک تصویر میں کئی چیزیں؟ نشان لگائیں۔ |
| `compose.question` | What are you asking? | کیا پوچھنا ہے؟ |
| `compose.question.default` | Which one? | کون سا؟ |
| `compose.submit` | Get the link | لنک بنائیں |
| `share.title` | Send it | بھیجیں |
| `share.whatsapp` | Share on WhatsApp | واٹس ایپ پر بھیجیں |
| `share.copy` | Copy link | لنک کاپی کریں |
| `share.copied` | Copied | کاپی ہو گیا |
| `vote.prompt` | Tap the one you like | جو پسند ہے اس پر ٹیپ کریں |
| `vote.region` | Tap the exact one | بالکل وہی ٹیپ کریں |
| `vote.reason` | Why? (optional) | کیوں؟ (اختیاری) |
| `vote.name` | Your name | آپ کا نام |
| `vote.submit` | Send my pick | میرا جواب بھیجیں |
| `vote.sent` | Your pick is in | آپ کا جواب آ گیا |
| `vote.change` | Change my pick | جواب بدلیں |
| `result.leading` | {option} is ahead | {option} آگے ہے |
| `result.winner` | {option} wins | {option} جیت گیا |
| `result.tie` | It is a tie | برابر ہے |
| `result.none` | No picks yet | ابھی کوئی جواب نہیں |
| `result.save` | Save image | تصویر محفوظ کریں |
| `owner.close` | Close voting | ووٹنگ بند کریں |
| `owner.closed` | Voting closed | ووٹنگ بند ہے |
| `owner.delete` | Delete this | حذف کریں |
| `err.tooFew` | Add at least two options | کم از کم دو آپشن شامل کریں |
| `err.tooMany` | Six options is the limit | زیادہ سے زیادہ چھ |
| `err.tooBig` | That photo is too large. Try another. | تصویر بہت بڑی ہے |
| `err.expired` | This link has expired | یہ لنک ختم ہو چکا ہے |
| `err.closed` | Voting has closed on this one | اس پر ووٹنگ بند ہو چکی ہے |
| `err.generic` | That did not work. Try again. | دوبارہ کوشش کریں |
| `ai.busy` | Filling these in by hand today — the assistant is resting. | آج خود لکھ لیں |

### 16.3 Landing page copy

> **One link. Everyone picks.**
> You are standing in the shop. They are not. Photograph the options, say what they cost, and send one link. Everyone taps the one they like, and you watch the answer arrive.
>
> *Three frames: 1. Snap the options → 2. Say what they are → 3. Send one link*
>
> **[ Ask people ]**  ·  *or look at one that is already running →*

### 16.4 Privacy note (about 250 words, plain language)

Must state, without hedging: no account is needed; photos are stored at an unguessable web address that anyone with the link can open; nothing is logged beyond timings; everything is deleted after 30 days; the owner can delete immediately; votes are tied to a browser cookie, not a person.

## 17. Pitch and promotion

### 17.1 Positioning

**Category:** group decisions for shopping.
**One line:** "One link. Everyone picks."
**Longer line:** "Picksy turns a burst of WhatsApp photos into one link where everyone taps the option they like — including the exact item inside a photo that has four of them."

### 17.2 For judges opening a cold link

Judges will not be pitched live; they will open the URL. The landing page must therefore do the pitching itself:

1. Headline and the loop in three frames, above the fold, no scroll needed.
2. A **live sample session that already has votes on it**, embedded. They can vote in it from the landing page. This is the demo.
3. One primary button. No navigation bar, no pricing, no "About".
4. Below the fold only: a one-paragraph note on what is original (region picking, voice entry), and the privacy line.

### 17.3 Forty-five second reel script

| Time | Shot | Voice / caption |
| --- | --- | --- |
| 0–4 s | A phone in a fabric shop, four suits on a counter | "Which one should I get?" |
| 4–9 s | A WhatsApp thread, eight photos, replies "2nd one", "the blue one" | "This never works." |
| 9–16 s | Picksy compose: four photos added, thumb holding the mic | "Snap them. Say what they are." |
| 16–22 s | Fields filling in by themselves, prices appearing | *(no voice — let it land)* |
| 22–27 s | Share sheet, WhatsApp, link sent | "Send one link." |
| 27–35 s | Second phone: taps a card; then taps a specific suit *inside* one photo | "They tap the one they mean. Even inside a photo." |
| 35–42 s | First phone: bars moving live, verdict card | "And you get an answer." |
| 42–45 s | Mark and line | "Picksy. One link. Everyone picks." |

Shoot vertical, 9:16. Two real phones, no screen recordings of a desktop browser. Natural light.

### 17.4 Slide outline (five slides, if ever needed)

1. The problem, as a real WhatsApp screenshot.
2. The loop, as the three frames.
3. The original bit: tap-a-region, shown not described.
4. Who pays: the boutique, not the daughter.
5. The link, large, and a QR code.

### 17.5 Award targeting

| Award | Fit | What to emphasise |
| --- | --- | --- |
| **Forwarded many times** | Strongest fit. The product is a forwarded link. | The OG preview and the verdict card |
| **Why didn't I think of that** | Strong. | Tap-a-region |
| **Shut up and take my money** | Plausible via shop mode. | The order-line verdict card |
| Main placing | Execution and Design carry 50 points | Polish the vote page above everything else |

### 17.6 Distribution beyond judging

Seed in family and university WhatsApp groups during wedding season, when the question is being asked daily anyway. Every session shared is an advertisement, because the chooser sees the product before they see the brand. Approach two boutiques in a local market with the shop-mode framing once the consumer version has run for a week.

## 18. Risks and the answer to each

| Risk | Likelihood | Answer |
| --- | --- | --- |
| Transcription of mixed Urdu-English is poor | Medium | Every field is editable; the typed path is equally good. Voice is a shortcut, never the only door. |
| OpenAI budget exhausted mid-demo | Medium | Fixture mode, daily IP quota, and a manual path that works with zero AI. The demo session is pre-seeded, not live-generated. |
| Region suggestion returns nonsense boxes | Medium | Suggestions are dashed and must be confirmed. Manual drawing is the primary path, suggestion is the assist. |
| Blob costs if someone uploads heavily | Low | 8 MB cap, 6 images per session, 30-day sweep, per-IP rate limit. |
| Judges open it on a slow connection | Medium | 90 KB JS budget, server-rendered shell, system fonts, lazy images. |
| It reads as "just a poll" | Medium | The landing page leads with region picking and voice, not with voting. |
| Nobody returns after one use | High, and accepted | v1 is not a retention product. The shop side is where retention lives, and that is v1.1. |

## 19. Definition of done

Picksy v1 is done when a person who has never seen it can, on a phone, on mobile data:

1. Open the production URL and understand what it is within ten seconds.
2. Create a session with four photos in under a minute, using voice.
3. Mark two items inside one of those photos.
4. Send the link to WhatsApp and see a correct preview.
5. Have three people vote without signing up for anything.
6. See the result update live and save the verdict card.

And the repository has: a green `npm run build`, a green `npm test`, a `DECISIONS.md` with every judgement call recorded, and no secret anywhere in its history.

## 20. Decisions already made — do not ask about these

| Question that might come up | The answer |
| --- | --- |
| Which framework? | Next.js 16 App Router, React 19, TypeScript. Fixed. |
| Tailwind or a UI library? | No. Hand-written CSS with the tokens in §8.4. |
| Edge runtime for speed? | No. Node.js, always. Edge is deprecated on Vercel. |
| Which database? | Upstash Redis. No Postgres in v1. |
| Where do images go? | Vercel Blob, uploaded directly from the browser. |
| WebSockets or SSE for live results? | Neither. Poll every 2 s per §9.7. |
| Should there be accounts? | No. Three ids per §9.6. |
| Cards or tiles? | Cards, in a count-aware grid per §8.2. |
| What image aspect ratio? | 4:5, `object-fit: cover`. |
| Dark mode? | Not in v1. |
| Which models? | `gpt-6.1-terra` and `gpt-6-luna` per §10.2, with the documented fallback. |
| What if the model is down or over budget? | The manual path. Never an error screen. |
| Maximum options? | 2 to 6. |
| How long is data kept? | 30 days, then deleted. |
| Can a voter change their mind? | Yes, until the session closes. |
| Urdu or English? | Both, per the string table in §16.2. |
| What is the repository called? | `picksy`, private, owner from `gh api user`. |
| Where does it deploy? | Vercel project `picksy`, production from `main`. |

Anything not on this list and not elsewhere in this document: pick the simplest option consistent with what is already built, record it in `DECISIONS.md`, and keep going.
