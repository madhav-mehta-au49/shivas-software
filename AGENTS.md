<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Shiva’s Salon desk demo

Read [the project document index](docs/README.md), the [PRD](docs/PRD.md) and [phase plan](docs/PHASE_PLAN.md) before implementation. Read the design, architecture, data, security, code style and testing documents relevant to the current phase.

Inspect current code and follow the existing Next.js guidance above. Implement the current phase and validate its gates before advancing. Keep the demo on fictional browser-local data, with Warm Ivory styling and shared calculations for checkout, stock and reports. Record completed checks and limitations in the phase plan. Production decisions follow client discovery.
