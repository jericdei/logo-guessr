# Deploying to Dokploy

The repo ships a production `docker-compose.yml` with two services:

| Service  | Image                         | Port | Notes                               |
| -------- | ----------------------------- | ---- | ----------------------------------- |
| `web`    | Next.js standalone on Node 24 | 3000 | Static UI + pages                   |
| `server` | Bun                           | 4000 | REST (`/api/*`) + WebSocket (`/ws`) |

SQLite lives in the `logo-guessr-data` named volume (`/data/logo-guessr.sqlite`), so it survives redeploys.

The recommended setup serves **both services on one domain**: Traefik sends `/api` and `/ws` to the
server and everything else to the web app. No CORS setup, and nothing gets baked into the web build.

## 1. Push the repo

Push this repository to GitHub, GitLab, Gitea or Bitbucket (whichever provider is connected to Dokploy).

## 2. Create the Compose service

1. In Dokploy, open (or create) a project → **Create Service** → **Compose**.
2. **General → Provider**: pick your Git provider, repository and branch.
3. **Compose Path**: `./docker-compose.yml` (compose type: _Docker Compose_).
4. Click **Deploy** once to build both images.

## 3. Point DNS

Create an `A` record for your domain (e.g. `logos.example.com`) pointing at the Dokploy server's IP.

## 4. Add domains

In the service's **Domains** tab, add three domains with the **same host**:

| Service name | Host                | Path   | Container port | HTTPS             |
| ------------ | ------------------- | ------ | -------------- | ----------------- |
| `web`        | `logos.example.com` | `/`    | `3000`         | on, Let's Encrypt |
| `server`     | `logos.example.com` | `/api` | `4000`         | on, Let's Encrypt |
| `server`     | `logos.example.com` | `/ws`  | `4000`         | on, Let's Encrypt |

Leave **Strip Path** off: the server expects the `/api` and `/ws` prefixes. Traefik gives longer path
rules priority, so `/api` and `/ws` beat the web app's `/` catch-all.

Then **Redeploy** so Dokploy applies the routing labels.

## 5. Verify

- `https://logos.example.com/api/health` → `{"ok":true}`
- Open the site in two browsers, create a private room and play a round.

## Alternative: separate subdomains

If you'd rather use e.g. `logos.example.com` (web) and `api.logos.example.com` (server):

1. In **Environment**, set:

   ```env
   NEXT_PUBLIC_SERVER_URL=https://api.logos.example.com
   CORS_ORIGIN=https://logos.example.com
   ```

   `NEXT_PUBLIC_SERVER_URL` is a **build argument**: changing it requires a redeploy (rebuild).
2. Add the `web` domain on `/` → port 3000 and the `server` domain on `/` → port 4000.

## Custom logos in production

Files in `apps/server/custom-logos` are baked into the server image, so committing them is enough.
To manage them without rebuilding, mount a volume on the `server` service and point
`CUSTOM_LOGOS_DIR` at it (e.g. `/data/custom-logos`), then restart the service after changes.

## Operational notes

- **Don't scale `server` beyond one replica.** Live rooms are held in memory; players in different
  replicas couldn't see each other.
- **Deploys end active games.** Unlike doodle, rooms aren't saved across restarts: players see
  "Reconnecting…" and then find the room gone. Deploy when nobody's mid-game.
- **Rendering is off the main thread.** Logos are rasterized with resvg on a worker pool while the
  previous round plays, so a busy server doesn't stall sockets. Each round costs a few hundred
  milliseconds of CPU.
- **Backups**: back up the `logo-guessr-data` volume (only the leaderboard lives there). Dokploy
  prefixes volume names with the project/app name; check with `docker volume ls`.
- **Run the production stack locally**: `docker compose up --build`, then add a reverse proxy, or
  temporarily publish the ports and set `NEXT_PUBLIC_SERVER_URL=http://localhost:4000`.
