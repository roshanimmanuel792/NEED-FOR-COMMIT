# Need for Commits

A multiplayer open-world racing game that transforms a developer's GitHub journey into a living, evolving world.

Design docs live in [`docs/`](./docs/). Documentation is the source of truth — code follows docs.

## Quick start

```bash
pnpm install
cp .env.example .env

# Postgres (local install or Docker)
# Docker: pnpm db:up
# Local PG: set ADMIN_DATABASE_URL then:
pnpm db:bootstrap
pnpm db:migrate

pnpm dev
```

- Client: http://localhost:5173
- API: http://localhost:3000/api/v1/health

### Controls

| Input | Action |
|-------|--------|
| **W / A / S / D** | Drive (spawn starts inside the home garage) |
| **Click** | Free look (pointer lock) |
| **RMB** | Peek orbit |
| **Scroll** | Zoom |
| **Run cycle** | Spend Build Points → buildings grow (demo tops up BP so you always see growth) |

### GitHub OAuth

1. Create an OAuth App at https://github.com/settings/developers
2. Homepage URL: `http://localhost:5173`
3. Authorization callback URL: `http://localhost:3000/api/v1/auth/github/callback`
4. Put Client ID + Secret in `.env` as `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`
5. Restart the server

Without OAuth credentials, use **Continue as demo** on the login screen.

## Deploy

See [`docs/DEPLOY.md`](./docs/DEPLOY.md) for Docker Compose and Railway.

```bash
# Full local stack (Postgres + API + worker + web)
docker compose up -d --build
# → http://localhost:8080
```

## Monorepo

```
apps/client   — React Three Fiber game client
apps/server   — Fastify API + WebSocket
apps/worker   — GitHub sync + construction cycles

packages/types        — Shared domain types
packages/config       — Env + gameplay tuning
packages/shared       — Utilities
packages/progression  — XP, Build Points, unlocks
packages/world        — World state + generation
packages/github       — GitHub API integration
packages/networking   — WebSocket protocol
```

## Core loop

Code → GitHub → Session analysis → Developer XP + Build Points → Construction cycle → World evolves → Explore / drive / invite friends

Enjoy the Game as well as Your Tech Journey  
built By Roshan

## Phase status (V1)

| Phase | Status |
|-------|--------|
| 1 Monorepo + driveable town | Done |
| 2 Postgres persistence | Done |
| 3 GitHub OAuth + sync | Done |
| 4 Session → XP / Build Points | Done |
| 5 Construction cycles | Done |
| 6 Host-world multiplayer | Done |
| 7–10 UI polish, live world, districts, repo buildings | Done |
| Growth toasts, garage leave beat, deploy scaffolding | Done |

Out of scope for V1 (see docs): championships, vehicle customization economy, clubs, marketplace.
