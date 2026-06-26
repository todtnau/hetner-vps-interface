# Hetzner VPS Manager

A small self-hosted web app for spinning up Hetzner Cloud servers without touching the Hetzner console. Pick a location, a server type, an OS image or one of your own snapshots, and (optionally) SSH keys already saved in your Hetzner account — then create the server.

The Hetzner API token lives only on the server side (Node/Express). The browser never sees it.

## 1. Get a Hetzner API token

1. Hetzner Cloud Console → your project → **Security → API Tokens**
2. Generate a token with **Read & Write** permission
3. Copy it — you'll paste it into Coolify as an environment variable

## 2. Deploy on Coolify

1. Push this folder to a Git repo (GitHub/GitLab/etc.), or use Coolify's "deploy from a Dockerfile" option directly.
2. In Coolify: **New Resource → Application → Dockerfile** (it will detect the included `Dockerfile`).
3. Set the environment variable:
   - `HETZNER_API_TOKEN` = the token from step 1
   - (optional) `PORT` = `3000` (Coolify maps the container port automatically)
4. Set the exposed port to `3000`.
5. Deploy. Once it's up, open the app URL and you'll see the form load your locations, server types, images, and SSH keys live from Hetzner.

No database, no build step, no extra services required.

## Running locally (optional, for testing before deploying)

```bash
cp .env.example .env
# edit .env and paste your token
npm install
npm start
# open http://localhost:3000
```

## How it works

- `server.js` — Express app. Proxies a handful of read endpoints (`/locations`, `/server_types`, `/ssh_keys`, `/images`) and one write endpoint (`POST /servers`) to `api.hetzner.cloud/v1`, attaching the `Authorization: Bearer <token>` header server-side.
- `public/` — static frontend (no build step / no framework). Fetches the proxied endpoints, renders selectable location tiles, server-type cards with live monthly pricing, an OS-image/snapshot toggle, and an SSH key checklist, then POSTs the selections to create the server.

## Notes

- **Snapshots vs OS images**: Hetzner snapshots are just a special type of "image". The toggle in the UI switches between `type=system` (stock OS images) and `type=snapshot` (your saved snapshots) — whichever is selected is sent as the server's `image`.
- **No SSH keys selected**: Hetzner will return a one-time root password in the API response instead, which the app displays after creation.
- **Pricing shown** is the server type's gross monthly price for the selected location, as reported live by the Hetzner API (so it stays correct even if Hetzner changes prices).
- If a server type isn't available in a given location, it's simply filtered out of the list for that location.
