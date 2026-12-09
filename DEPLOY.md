# Deploying GetPlay.one

The site needs a Node host (the admin login, hidden links and postback run in `server.js`).
No `npm install` is needed: there are no dependencies.

## Environment variables
| Name | Purpose |
|---|---|
| `ADMIN_USER`, `ADMIN_PASSWORD` | Admin login (use a long random password) |
| `SESSION_SECRET` | Signs login cookies (32+ random bytes) |
| `POSTBACK_SECRET` | Key inside the postback URL |
| `TRUST_PROXY=1` | Behind Render/Railway/Caddy/nginx so rate limits see the real visitor IP |
| `COOKIE_SECURE=1` | HTTPS only cookies (set when served over HTTPS) |
| `PORT` | Set automatically by most hosts |

## What must persist (use a disk/volume)
- `games-data.js` (games + settings written by the admin panel)
- `data/` (download links, stats)
- `uploads/` (cover images)

If your host wipes files on every deploy, mount a volume at these paths, or the admin changes are lost.

## Option A: VPS (cheapest, simplest)
1. Install Node 18+ and Caddy. Copy this folder to `/srv/getplay`.
2. Create `/srv/getplay/.env` from `.env.example`.
3. Run with PM2: `pm2 start server.js --name getplay && pm2 save`
4. Caddyfile:
   ```
   getplay.one {
     reverse_proxy 127.0.0.1:8123
   }
   ```
   (Caddy gets the HTTPS certificate automatically; keep `TRUST_PROXY=1` and `COOKIE_SECURE=1`.)

## Option B: Docker host (Render, Railway, Fly.io)
Build from the `Dockerfile`, add the environment variables above, mount a persistent volume
for `/app/data` and `/app/uploads`, and point your domain at the service.
Health check path: `/healthz`

## After it is live
1. Open `https://getplay.one/admin.html`, sign in, add each game's Android/iOS link, press **Publish changes**.
2. In **Download & CPA offer settings**, tick **Verify with postback**, fill the **Sub-ID field name**,
   copy the **Postback URL** into AdBlueMedia, and replace `{SUBID}` with their macro.
3. Do one real offer completion yourself and confirm the file downloads.
