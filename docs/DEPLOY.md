# DEPLOY.md

# Need for Commits — Deployment

Two supported paths: Docker Compose (any VPS) and Railway.

---

## Environment variables

| Variable | Service | Purpose |
|----------|---------|---------|
| `DATABASE_URL` | api | Postgres connection string |
| `PORT` | api | API port (default 3000) |
| `JWT_SECRET` | api | Session token signing — set a long random value |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | api | GitHub OAuth app |
| `GITHUB_CALLBACK_URL` | api | `https://<api-domain>/api/v1/auth/github/callback` |
| `CLIENT_URL` | api | Where to redirect after login, e.g. `https://<web-domain>` |
| `INTERNAL_JOB_SECRET` | api + worker | Shared secret for worker → api job endpoints |
| `API_INTERNAL_URL` | worker | Internal URL of the api service |
| `VITE_API_URL` / `VITE_WS_URL` | web (build-time) | Only needed when the client is NOT served behind the nginx proxy |

---

## Option A — Docker Compose

```bash
docker compose up -d --build
```

Services:

- `postgres` — data volume `nfc_pg_data`
- `api` — runs DB migrations on start, listens on `:3000`
- `worker` — session analysis + construction cycles on a schedule
- `web` — nginx serving the client on `:8080`, proxying `/api` and `/game` to `api`

Play at `http://localhost:8080`.

---

## Option B — Railway (recommended for friends)

### One-time setup

1. Install the CLI: `npm i -g @railway/cli`
2. `railway login`
3. From the repo root:

```bash
railway init
# Create / select a project, then:
railway add --database postgres
```

4. Create **three** services from the same GitHub repo (or link the repo in the Railway dashboard):

| Service | Root / config | Notes |
|---------|---------------|-------|
| **api** | repo root · `railway.toml` | Dockerfile `apps/server/Dockerfile`, health `/api/v1/health` |
| **worker** | set config path `apps/worker/railway.toml` | Needs `API_INTERNAL_URL` + `INTERNAL_JOB_SECRET` |
| **web** | set config path `apps/client/railway.toml` | Set build args below |

5. Variables (Railway dashboard → each service):

**api**
```
DATABASE_URL=${{Postgres.DATABASE_URL}}
JWT_SECRET=<long-random>
INTERNAL_JOB_SECRET=<shared-secret>
GITHUB_CLIENT_ID=...
GITHUB_CLIENT_SECRET=...
GITHUB_CALLBACK_URL=https://<api-public-domain>/api/v1/auth/github/callback
CLIENT_URL=https://<web-public-domain>
```

**worker**
```
API_INTERNAL_URL=http://api.railway.internal:3000
INTERNAL_JOB_SECRET=<same-as-api>
```
(If private networking hostname differs, use the api service's private URL from Railway.)

**web** (build-time)
```
VITE_API_URL=https://<api-public-domain>/api/v1
VITE_WS_URL=wss://<api-public-domain>/game
```

6. Generate public domains for **api** and **web**.
7. Update the GitHub OAuth app Homepage + Callback to those domains.
8. Deploy:

```bash
railway up
```

Or push to `main` if the project is connected to GitHub auto-deploys.

Migrations run automatically when the api container boots.

### Demo growth online

Unauthenticated / demo play auto-tops Build Points before a construction cycle, so **Run cycle** visibly upgrades a building for visitors without a GitHub account.

---

## GitHub OAuth app

Create at github.com → Settings → Developer settings → OAuth Apps:

- Homepage URL: `https://<web-domain>`
- Authorization callback URL: `https://<api-domain>/api/v1/auth/github/callback`

---

## Smoke check after deploy

1. `GET https://<api-domain>/api/v1/health` returns ok.
2. Open the web domain → demo mode loads; you spawn inside the home garage.
3. Click **Run cycle** → toast + gold beacon on an upgraded building.
4. Sign in with GitHub → repo buildings appear; invite a friend.

---

## CI

GitHub Actions runs typecheck + client build + world tests on every push to `main` (`.github/workflows/ci.yml`).
