# Picksy — notes for agents

Read `PLAN.md` first. It is the specification and it is the authority.
Record every judgement call in `DECISIONS.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Module boundaries (enforced by `test/boundaries.test.ts`)

- `app/api/*` and `lib/*` are server-only.
- `lib/client/*` and `components/*` are browser-only, and may import from `lib/`
  only `lib/language.ts`, `lib/ids.ts` and type-only imports of `lib/types.ts`.
- `lib/model.ts` is the only file that imports the AI SDK.
- `lib/redis.ts` is the only file that constructs a Redis client.
