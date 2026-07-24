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

### GitHub OAuth (Phase 3)

1. Create an OAuth App at https://github.com/settings/developers  
2. Homepage URL: `http://localhost:5173`  
3. Authorization callback URL: `http://localhost:3000/api/v1/auth/github/callback`  
4. Put Client ID + Secret in `.env` as `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`  
5. Restart the server  

Without OAuth credentials, use **Continue as demo** on the login screen.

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
