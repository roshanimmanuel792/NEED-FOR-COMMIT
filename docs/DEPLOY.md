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

## Option B — Railway

1. Create a Railway project and add a **PostgreSQL** plugin.
2. Add three services from this GitHub repo:

   | Service | Settings |
   |---------|----------|
   | api | Build: Dockerfile `apps/server/Dockerfile`, context repo root |
   | worker | Build: Dockerfile `apps/worker/Dockerfile`, context repo root |
   | web | Build: Dockerfile `apps/client/Dockerfile`, context repo root |

3. Set environment variables:
   - api: `DATABASE_URL` (from the Postgres plugin), `JWT_SECRET`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL`, `CLIENT_URL`, `INTERNAL_JOB_SECRET`
   - worker: `API_INTERNAL_URL` (api private URL), `INTERNAL_JOB_SECRET`
   - web: build args `VITE_API_URL=https://<api-domain>/api/v1` and `VITE_WS_URL=wss://<api-domain>/game`
     (on Railway the client talks to the API's public domain directly — the nginx proxy targets a compose hostname that does not exist there)
4. Generate public domains for `api` and `web`.
5. Update the GitHub OAuth app callback to the api domain.

Migrations run automatically when the api container boots.

---

## GitHub OAuth app

Create at github.com → Settings → Developer settings → OAuth Apps:

- Homepage URL: `https://<web-domain>`
- Authorization callback URL: `https://<api-domain>/api/v1/auth/github/callback`

---

## Smoke check after deploy

1. `GET https://<api-domain>/api/v1/health` returns ok.
2. Open the web domain → demo mode loads a driveable town.
3. Sign in with GitHub → repo buildings appear.
4. `Run cycle` button applies build points and reports growth.
