# Need for Commits — Project Map

A browser multiplayer racing game whose city is a persistent map of the player’s GitHub journey. Code is the input. The world is the output. Friends visit worlds; they do not compare stats.

`docs/` is the design source of truth. This file is the **codebase map**: what exists, how it is wired, and where to look.

---

## What it is

Players already write software. The game celebrates that by turning coding sessions into a driveable city.

- Every player owns **one world**, generated once, evolved forever.
- Repositories become **places**, not menu items.
- Construction is **batched**, not instant — yesterday’s code becomes today’s skyline.
- Visitors drive in the **host’s** world. They never change host XP, Build Points, or buildings.

V1 is playable: driveable starter town, Postgres persistence, GitHub OAuth + sync, session → XP/BP, construction cycles, host-world multiplayer, repo buildings, growth toasts.

Out of V1: championships, vehicle customization economy, clubs, marketplace.

---

## Core loop

```
Code → GitHub → Session analysis → XP + Build Points
     → Construction cycle → World evolves → Drive / invite friends
```

GitHub is an **input**, never the gameplay engine. The client never computes XP or mutates the world.

---

## How to think about the architecture

Three deployable apps, domain logic in packages, SQL only in the server repositories.

```
GitHub API
    │
    ▼
@nfc/github          normalize activity / OAuth / repos
    │
    ▼
apps/server          Fastify REST + WebSocket
    │  services: auth, sync, session, progression apply, construction, world, multiplayer
    │  SQL: apps/server/src/db/repositories.ts
    ▼
PostgreSQL           persistent truth
    │
    ├── apps/worker  polls internal job endpoints (sessions + construction)
    └── apps/client  React Three Fiber — renders, drives, talks REST + WS
```

**Allowed flow:** GitHub → Session → Progression → Construction → World → Rendering

**Forbidden:** client → GitHub / Postgres; construction → UI; world package → GitHub; rendering → gameplay formulas.

---

## Monorepo

pnpm workspace. Node `>=22.13`. Package names are `@nfc/*`.

```
apps/
  client/     Vite + React Three Fiber + Rapier. Port 5173.
  server/     Fastify API (:3000) + WebSocket (/game).
  worker/     Cron-like jobs. Calls API; no direct DB.

packages/
  types/        Domain types shared by everyone.
  config/       gameplayConfig — XP, districts, construction costs, tick rates.
  shared/       env, logger, clamp/lerp/hash. No formulas.
  db/           pg pool, migrations, bootstrap. No business logic.
  github/       OAuth, GitHub REST, activity normalization. Never writes world.
  progression/  Pure XP / BP / session scoring. No I/O.
  world/        Seed, starter layout, district regions, repo plot placement.
  networking/   Client/server WebSocket message types + parsers.

docs/           Design specs (VISION, GAMEPLAY, SYSTEM_DESIGN, …).
```

Architecture docs mention `apps/admin`, `packages/ui`, `packages/game-engine`, `packages/assets`. Those are **planned, not present**.

---

## Runtime connections

### Local stack

| Piece | URL | Role |
|-------|-----|------|
| Client | http://localhost:5173 | Game UI + 3D |
| API | http://localhost:3000/api/v1 | REST |
| WS | ws://localhost:3000/game | Vehicle + world events |
| Worker | (no port) | Hits `/api/v1/internal/*` with `x-job-secret` |
| Postgres | localhost:5432 | `need_for_commits` |

Vite proxies `/api` and `/game` to the server, so the client always uses same-origin `/api/v1` and `/game`. Docker nginx does the same on `:8080`.

`pnpm dev` runs client + server + worker in parallel.

### Client boot

1. `App` checks `/auth/status`, then JWT in the URL (`?token=`) after OAuth.
2. No token → login (GitHub or **Continue as demo**).
3. Token (or demo) → `GET /me`, optional session analyze + construction cycle, then `GET /world`, `/progression`, `/construction`.
4. Canvas renders `GameScene`. HUD overlays stats + multiplayer panel.
5. If a world id is known, `useGameSocket` authenticates and `JoinWorld`.

Demo play uses a fixed player id `00000000-0000-4000-8000-000000000001`. Unauthenticated REST falls back to that player (`resolveAuth`).

### Server request path

```
HTTP  Fastify routes  →  services  →  repositories (SQL)  →  Postgres
WS    /game           →  multiplayerRooms (in-memory) + vehicle broadcast
```

Controllers stay thin in `apps/server/src/routes/index.ts`.

---

## Auth

GitHub OAuth is the real identity. The browser never talks to GitHub with privileged tokens.

```
Client → GET /auth/github → GitHub authorize
      → GET /auth/github/callback?code&state
      → upsert player + encrypt token into github_accounts
      → create world once
      → JWT (7d) redirect to client as ?token=
      → fire-and-forget repo sync + session analysis
```

- JWT in `Authorization: Bearer`. Stored in `localStorage` (`nfc_session_token`).
- GitHub access tokens are AES-256-GCM encrypted using a key derived from `JWT_SECRET`.
- Logout revokes the GitHub token (best-effort) and clears `oauth_reference`.
- OAuth `state` is in-memory on the API process (dev). Production should move this to Redis/cookies.

Protected routes use `requireAuth`. World/progression/construction GETs use `resolveAuth` (demo fallback).

---

## Progression pipeline

Only **one awarded session per UTC day** per player. Empty GitHub windows award nothing. After an empty poll, the analyzer waits 10 minutes before hitting GitHub again.

```
GitHub events (last window, or 7 days on first run)
  → @nfc/github fetchNormalizedActivity
  → estimateSessionQuality (commits, merged PRs, issues, releases, repos, events)
  → @nfc/progression awardFromSessionQuality
       XP  ≈ 10–50
       BP  ≈ 5–30
  → recordSessionAndAward (advisory lock, bump developer_progress)
```

Quality formulas live in packages. Persistence lives in `recordSessionAndAward`. The client only displays level, XP bar, and Build Points.

Levels come from `gameplayConfig.developerLevelThresholds`. District unlocks are gated by `districtUnlockLevels` (starter + downtown at 1; harbor 8; industrial 10; airport 20; mountains 35; AI 40).

---

## Construction

**Only** `constructionService` + `runConstructionCycleForWorld` may spend Build Points into persistent world changes.

1. `ensureConstructionQueue` seeds jobs if none are active: town center, garage, a repo building, main road, next eligible district.
2. Cycle spends up to `maxPointsPerCycle` (15) from the player’s bank.
3. Completed jobs: building level +1 (max 5), road level +1 (max 3), or district `unlocked = true`.
4. World `current_version` bumps. Rooms get `WorldUpdated` / `ConstructionCompleted` / `DistrictUnlocked`.

Demo / first-login can seed a small BP budget so “Run cycle” always has a chance to show growth. Real players do not get free BP after they have sessions or a bank.

Worker interval: 1 min construction in dev, `cycleIntervalMinutes` (60) in production. Session job: 5 min dev, 1 hour prod.

---

## World

Generated **once** from `createWorldSeed(playerId)`. Never regenerated. Plots never move.

Starter plots (garage, home, town center, fuel, coffee, workshop) plus reserved district footprints. Downtown starts unlocked with starter town.

Synced GitHub repos get a stable `plot-repo-{id}` via `generateRepositoryPlot`. Private repo names are hidden from the client (`"Private repository"`). One building per repository (unique index).

The client reconstructs district **geometry** from the seed (`generateDistrictRegions`) and uses API data for plots, levels, and unlocks.

---

## Client (what renders)

```
App
 ├─ LoginScreen
 ├─ Canvas + Rapier Physics
 │    GameScene → StarterTown, WorldDistricts, Vehicle, RemoteVehicles, FollowCamera
 └─ Hud + MultiplayerPanel + growth toasts
```

- Drive: WASD. Spawn is inside the home garage. Click = pointer lock look. RMB = peek. Scroll = zoom.
- Zustand: `vehicleStore` (speed HUD), `multiplayerStore` (remotes).
- `growthPlots` highlights buildings that just leveled (about 25s).
- Visiting a host: load snapshot, disable construction UI, still drive + see remotes. Host disconnect kicks visitors home.

The client **does not** own progression. `POST /construction/cycle/demo` is the discover-growth button.

---

## Multiplayer

Not an MMO. Host-world rooms, in memory on the API process.

**HTTP:** list worlds, create invite (1h hex code), join by code, read-only host snapshot.

**WebSocket `/game`:**

| Client | Server |
|--------|--------|
| `Authenticate { token }` | `Authenticated { playerId }` |
| `JoinWorld { worldId }` | `WorldSnapshot`, `PlayerJoined` |
| `MoveVehicle { state, seq }` | `VehiclePosition` (to others) |
| `LeaveWorld` | `PlayerLeft` / `HostDisconnected` |

Construction broadcasts `WorldUpdated`, `ConstructionCompleted`, `DistrictUnlocked` into the room.

Host leaving closes the session for visitors. Invites and rooms are **not** in Postgres — they die if the API process restarts.

---

## Data model (Postgres)

Truth lives in the DB. Runtime (vehicles, rooms, invites) does not.

```
players ─┬─ github_accounts (encrypted oauth_reference)
         ├─ developer_progress (xp, level, build_points, lifetime_sessions)
         ├─ repositories
         ├─ sessions (quality_score, processed_at)
         └─ worlds (world_seed immutable, current_version)
                ├─ districts
                ├─ buildings  (plot_id, kind, level, xyz; optional repository_id)
                ├─ roads
                └─ construction_queue
```

Migrations: `packages/db/migrations/` (`001` schema, `002` one building per repo, `003` one active job per target, `004` refund ineligible district jobs).

SQL belongs only in `apps/server/src/db/repositories.ts`. `@nfc/db` is pool + `withTransaction` + migrate/bootstrap.

---

## REST surface (`/api/v1`)

| Method | Path | Notes |
|--------|------|--------|
| GET | `/health`, `/version`, `/auth/status` | Public |
| GET | `/auth/github`, `/auth/github/callback` | OAuth |
| POST | `/auth/logout` | Revoke GitHub + drop token ref |
| GET | `/me`, `/progression`, `/world`, `/world/summary`, `/construction` | Demo fallback OK |
| POST | `/construction/cycle`, `/cycle/demo`, `/demo-grant` | Spend / seed BP |
| GET/POST | `/repositories`, `/repositories/sync` | Auth required |
| GET/POST | `/sessions`, `/sessions/analyze`, `/analyze/now` | Auth required |
| GET/POST | `/internal/sessions/run`, `/internal/construction/run` | `x-job-secret` |
| GET/POST | `/multiplayer/worlds`, `/invite`, `/join`, `/worlds/:id/snapshot` | Auth required |

Envelope: `{ success, data }` or `{ success: false, error: { code, message } }`.

---

## Package dependency map

```
types ← config, shared, networking, world, progression, github
config ← world, progression, server
shared ← almost everything
github ← progression (quality estimate), server
progression ← server
world ← server, client (layout helpers only)
networking ← server, client
db ← server only
```

Client depends on: `config`, `networking`, `shared`, `types`, `world`.  
It does **not** depend on `github`, `progression` formulas, or `db`.

---

## Local run

```bash
pnpm install
cp .env.example .env
pnpm db:up          # or local Postgres + ADMIN_DATABASE_URL
pnpm db:bootstrap   # create DB (local PG)
pnpm db:migrate
pnpm dev
```

GitHub OAuth: callback `http://localhost:3000/api/v1/auth/github/callback`. Without credentials, use demo login.

Docker: `docker compose up -d --build` → http://localhost:8080 (postgres, api, worker, nginx web).

CI (`.github/workflows/ci.yml`): install, typecheck, client build, `@nfc/world` tests.

---

## Invariants (do not break)

1. One monorepo, one world per player, seed never rewritten.
2. GitHub never writes buildings directly — only via construction / repo plot assignment.
3. Progression is server-side. Client is presentation + input.
4. Construction is the only persistent world mutator.
5. Visitors cannot spend the host’s Build Points or change host progression.
6. No spam reward: empty activity = no award; one session/day.
7. No punishment for inactivity. Nothing decays.
8. Do not invent gameplay. Change `docs/` first, then `gameplayConfig`, then code.
9. No circular package deps. No SQL outside repositories.

---

## Where to change what

| Goal | Start here |
|------|------------|
| XP / BP / levels / costs | `packages/config`, `packages/progression` |
| GitHub fetch / OAuth | `packages/github`, `authService`, `syncService`, `sessionService` |
| Buildings, districts, plots | `packages/world`, `worldService`, `constructionService` |
| New REST route | `apps/server/src/routes/index.ts` + a service |
| New WS packet | `packages/networking` then `ws/game.ts` + `useGameSocket.ts` |
| Schema | new file in `packages/db/migrations/` |
| Drive / camera / town mesh | `apps/client/src/scene/` |
| HUD / login / visit UI | `apps/client/src/ui/`, `App.tsx` |
| Job schedule | `apps/worker/src/index.ts` |

---

## Design docs (deeper, not code)

| Doc | Use when |
|-----|----------|
| `docs/VISION.md` | Why the game exists |
| `docs/DESIGN_PRINCIPLES.md` | Non-negotiables |
| `docs/GAMEPLAY.md` | Mechanics |
| `docs/SYSTEM_DESIGN.md` | Service boundaries + pipelines |
| `docs/ARCHITECTURE.md` | Intended repo / stack (some packages not built yet) |
| `docs/API.md` | HTTP contract |
| `docs/NETWORKING.md` | Host-world multiplayer |
| `docs/DATABASE.md` | Schema intent |
| `docs/WORLD.md` / `WORLD_GENERATION.md` | City layout |
| `docs/PROGRESSION.md` | XP / BP / anti-spam |
| `docs/SAVE_SYSTEM.md` | Persistence rules |
| `docs/DEPLOY.md` | Compose / Railway / Azure |
| `docs/VEHICLES.md` / `GAME_ENGINE.md` | Driving + engine intent (ahead of code) |
