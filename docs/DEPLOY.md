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

## Option C — Azure for Students (recommended free / no card)

GitHub Student Pack → **Azure for Students**. No credit card for the student offer. You create one Linux VM and run the existing Docker Compose stack.

**Play URL after setup:** `http://YOUR_PUBLIC_IP:8080`

---

### Part 1 — Activate Azure for Students

1. Open [education.github.com/pack](https://education.github.com/pack) while logged into your student GitHub.
2. Find **Azure** / **Azure for Students** → **Get offer** / **Sign up**.
3. Or go directly: [azure.microsoft.com/free/students](https://azure.microsoft.com/free/students/).
4. Sign in with a **personal Microsoft account** (Outlook/Hotmail) or school account if Azure accepts it.
5. Verify student status (GitHub Student Pack / school email).
6. Finish signup. You should land in the Azure Portal with a subscription like **Azure for Students**.

If signup fails, wait and retry, or use a different Microsoft account. Do **not** pick a paid subscription.

Confirm in portal: **Subscriptions** → you see **Azure for Students** and remaining credit.

---

### Part 2 — Create the Linux VM

1. Portal: [portal.azure.com](https://portal.azure.com)
2. Search **Virtual machines** → **Create** → **Azure virtual machine**
3. Basics:

| Field | Value |
|-------|--------|
| Subscription | Azure for Students |
| Resource group | Create new → `nfc-rg` |
| Virtual machine name | `nfc-game` |
| Region | Closest to you (e.g. Central India / South India / East US) |
| Image | **Ubuntu Server 22.04 LTS** — x64 Gen2 |
| Size | Prefer **Standard_B2s** (2 vCPU / 4 GB). If unavailable, **B1s** (tight but works for demos) |
| Authentication | **SSH public key** |
| Username | `azureuser` |
| SSH key | Generate new key pair → **Download private key** (`.pem`) — keep it safe |

4. **Disks:** OS disk → Standard SSD is fine.
5. **Networking:**
   - Public IP: Create new
   - NIC network security group: **Basic**
   - Public inbound ports: allow **SSH (22)** for now (we add game ports next)
6. Review + create → **Create** → when asked, download the private key if you haven’t.
7. Wait until VM shows **Running**.
8. Open the VM → copy **Public IP address**. Save it as `YOUR_IP`.

---

### Part 3 — Open game ports (NSG)

1. VM page → **Networking** / **Network settings**
2. Add inbound rules:

| Priority | Name | Port | Protocol | Source |
|----------|------|------|----------|--------|
| 1000 | SSH | 22 | TCP | Your IP (or Any if you must) |
| 1010 | NFC-Web | 8080 | TCP | Any |
| 1020 | NFC-API | 3000 | TCP | Any |

Port **8080** is what friends open. Port **3000** is for health/OAuth/WebSocket if needed.

---

### Part 4 — SSH from your Windows PC

1. Put the `.pem` file somewhere safe, e.g. `D:\keys\nfc-game.pem`
2. In PowerShell:

```powershell
icacls D:\keys\nfc-game.pem /inheritance:r
icacls D:\keys\nfc-game.pem /grant:r "$($env:USERNAME):(R)"

ssh -i D:\keys\nfc-game.pem azureuser@YOUR_IP
```

3. First connect: type `yes` when asked about fingerprint.

---

### Part 5 — Install Docker on the VM

Paste these on the VM (as `azureuser`):

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo $VERSION_CODENAME) stable" | sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-compose-plugin
sudo usermod -aG docker azureuser
```

Log out and back in so Docker works without `sudo`:

```bash
exit
```

Then SSH again:

```powershell
ssh -i D:\keys\nfc-game.pem azureuser@YOUR_IP
docker --version
docker compose version
```

---

### Part 6 — Clone the game and start it

```bash
cd ~
git clone https://github.com/roshanimmanuel792/NEED-FOR-COMMIT.git
cd NEED-FOR-COMMIT
```

Create a production env file for Compose (edit secrets):

```bash
nano .env.production
```

Paste (change the secrets):

```env
JWT_SECRET=change-this-to-a-long-random-string
INTERNAL_JOB_SECRET=change-this-shared-secret
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_CALLBACK_URL=http://YOUR_IP:3000/api/v1/auth/github/callback
CLIENT_URL=http://YOUR_IP:8080
```

Save: `Ctrl+O`, Enter, `Ctrl+X`.

Update `docker-compose.yml` api `environment` to pass those vars (or export them). Quick path — run with env inline:

```bash
export JWT_SECRET='your-long-random'
export INTERNAL_JOB_SECRET='your-shared-secret'
export GITHUB_CLIENT_ID=''
export GITHUB_CLIENT_SECRET=''
export GITHUB_CALLBACK_URL="http://YOUR_IP:3000/api/v1/auth/github/callback"
export CLIENT_URL="http://YOUR_IP:8080"

docker compose up -d --build
```

First build takes several minutes.

Check:

```bash
docker compose ps
curl http://127.0.0.1:3000/api/v1/health
```

On your phone/PC browser open:

```text
http://YOUR_IP:8080
```

Use **Continue as demo** first. Drive with WASD. Click **Run cycle** to see growth.

---

### Part 7 — GitHub OAuth (so friends can sign in)

1. GitHub → Settings → Developer settings → **OAuth Apps** → New
2. Application name: `Need for Commits`
3. Homepage URL: `http://YOUR_IP:8080`
4. Authorization callback URL: `http://YOUR_IP:3000/api/v1/auth/github/callback`
5. Create → copy Client ID + generate Client Secret
6. On the VM, set `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET`, then:

```bash
cd ~/NEED-FOR-COMMIT
docker compose up -d --build api
```

(Or restart the stack after putting secrets into the api service env in `docker-compose.yml`.)

---

### Part 8 — Share with friends

Send them:

```text
http://YOUR_IP:8080
```

Tips:

- Keep the Azure VM **Running** (portal → VM → Start if stopped). Stopped VM = game offline; stopping saves credit.
- Student credit is limited — stop the VM when nobody is playing for days.
- IP may change if you deallocate the VM; then update GitHub OAuth URLs.
- For a stable name later, add an Azure DNS name label on the Public IP (optional).

---

### Troubleshooting

| Problem | Fix |
|---------|-----|
| Can’t SSH | Check port 22 NSG; correct `.pem` + username `azureuser` |
| Browser timeout | Open NSG port **8080**; VM Running; `docker compose ps` |
| API health fails | `docker compose logs api` — often DB still starting; wait 30s |
| OAuth error | Callback URL must match exactly, including `http` and port `3000` |
| Out of credit / size unavailable | Try another region or smaller size (B1s) |
| Build OOM on B1s | Prefer B2s; or build fewer services / add swap |

```bash
# Useful commands on the VM
docker compose logs -f api
docker compose logs -f web
docker compose restart
docker compose down
docker compose up -d --build
```

---

## Option B — Railway (only if you still have free trial credit)

1. `npx @railway/cli login`
2. Create project + Postgres + three services (api / worker / web) from this repo’s Dockerfiles.
3. Set env vars from the table at the top of this doc.
4. See earlier commits / Railway dashboard for service wiring.

---

## GitHub OAuth app

Create at github.com → Settings → Developer settings → OAuth Apps:

- Homepage URL: `http://YOUR_IP:8080` (Azure) or your web domain
- Authorization callback URL: `http://YOUR_IP:3000/api/v1/auth/github/callback` (Azure) or `https://<api-domain>/api/v1/auth/github/callback`

---

## Smoke check after deploy

1. `GET http://YOUR_IP:3000/api/v1/health` returns ok.
2. Open `http://YOUR_IP:8080` → demo mode loads; you spawn inside the home garage.
3. Click **Run cycle** → toast + gold beacon on an upgraded building.
4. Sign in with GitHub → repo buildings appear; invite a friend.

---

## CI

GitHub Actions runs typecheck + client build + world tests on every push to `main` (`.github/workflows/ci.yml`).
