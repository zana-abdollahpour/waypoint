# Project Rules

## Stack

- Next.js 16 (App Router), React 19, TypeScript strict mode
- Postgres for database, auth, and storage
- Deploy target: Vercel

## Conventions

- Server Components by default; Client Components only when interactivity requires it
- All database access through typed query functions, never inline in components
- No `any`. If a type is unknown, model it.
- Environment variables typed and validated at startup, never read raw
- Read DESIGN.md before any UI work; match the visual spec exactly

## Working agreement

- Read CONTRACT.md before implementing any feature
- When a task is ambiguous, ask before building — do not assume
- Make the smallest change that satisfies the requirement
- After any multi-file change, summarize what changed and why

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
