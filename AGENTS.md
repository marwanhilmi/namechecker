# AGENTS.md

## Cursor Cloud specific instructions

### Overview

**namechecker** is a Bun monorepo (Turborepo) that checks project name availability across 9+ services (GitHub, npm, PyPI, crates.io, JSR, RubyGems, Bluesky, Twitter/X, domains). It has two interfaces: a **Next.js 16 web app** (`apps/web`) and a **CLI** (`packages/cli`), both powered by a shared plugin core (`packages/core`).

### Prerequisites

- **Bun 1.3.6** is required (specified in `package.json` `packageManager` field). Install via `curl -fsSL https://bun.sh/install | bash -s "bun-v1.3.6"`.
- No databases, Docker, or external infrastructure needed.
- Internet access is required — all checker plugins make outbound HTTP calls to public APIs.

### Common commands

All standard dev commands are in root `package.json` and orchestrated by Turborepo:

| Task | Command | Notes |
|------|---------|-------|
| Install deps | `bun install` | |
| Dev server | `bun dev` | Starts Next.js on port 3000 |
| Build | `bun run build` | Production build of the web app |
| Lint | `bun run lint` | Runs `oxlint` with type-aware rules (web package only) |
| Typecheck | `bun run typecheck` | Runs `tsgo --noEmit` (web package only) |
| Format | `bun run fmt` | Runs `oxfmt --write` |
| CLI check | `bun run check <name>` | Checks name availability via CLI |
| CLI list | `bun run cli -- list` | Lists available plugins |

### Non-obvious caveats

- **`VERCEL_TOKEN`** env var is needed for the domain availability checker (Vercel plugin). Without it, that plugin shows "Unknown" status — the rest of the app works fine.
- **`X_API_KEY`** env var is optional; without it the app falls back to `twitter-scrape` (no API key needed), though it may get rate-limited.
- The web app typecheck uses **`tsgo`** (TypeScript native preview / TS 7), not `tsc`. This is the `@typescript/native-preview` package.
- The linter is **`oxlint`** (not ESLint). It runs with `--type-aware --type-check` flags.
- The formatter is **`oxfmt`** (not Prettier).
- Only `@namechecker/web` has `lint` and `typecheck` scripts; the other packages have no lint/typecheck tasks defined.
- The CLI can be run directly without building: `bun run packages/cli/src/main.ts check <name>`.
