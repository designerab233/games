# Deploy on Cloudflare Workers

Everything runs on one Worker: the public site (static assets), the admin panel, hidden download links,
the postback and the stats. Data lives in a **D1** database (tables are created automatically).

## One-time setup
1. `npm install`
2. `npx wrangler login`
3. Create the database and copy the printed `database_id` into `wrangler.jsonc` (`d1_databases`):
   `npx wrangler d1 create getplay`
4. First deploy: `npm run deploy`
5. Set the four secrets (each command asks you to paste the value):
   ```
   npx wrangler secret put ADMIN_USER
   npx wrangler secret put ADMIN_PASSWORD      # long and random (16+ characters)
   npx wrangler secret put SESSION_SECRET      # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   npx wrangler secret put POSTBACK_SECRET     # node -e "console.log(require('crypto').randomBytes(18).toString('base64url'))"
   ```
6. In the dashboard: Workers & Pages > your Worker > Settings > Domains & Routes > add `getplay.one`.

Later updates: `npm run deploy`.

## If the Worker is connected to GitHub (Workers Builds)
Set the **Build command** to `npm run build` and keep the deploy command as `npx wrangler deploy`.
Add the four secrets under Settings > Variables and Secrets. Commit the real `database_id` in `wrangler.jsonc`.

## After it is live
1. Open `https://getplay.one/admin.html`, sign in, add each game's links, press **Publish changes**.
2. Download & CPA offer settings: tick **Verify with postback**, fill the **Sub-ID field name**,
   copy the **Postback URL** into AdBlueMedia (replace `{SUBID}` with their macro).
3. Complete one real offer yourself and check the file downloads and the stats go up.

## Notes
- Local test: `npm run dev:cf` (copy `.dev.vars` values from `.env.example`; the file is git-ignored).
- Cover images uploaded in the admin are stored in D1 (max 1.2 MB each). Bundled images in `uploads/` are served as static files.
- Changes you publish show on the site immediately (the games file is generated per request).
- Login is limited to 5 wrong tries per 15 minutes per IP (and 60 overall).
