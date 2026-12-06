# مكتب الأمل للخدمات العامة — Al-Amal Public Services (Cloudflare Workers)

Full-stack Arabic RTL web application for **Al-Amal Public Services Office (مكتب الأمل للخدمات العامة)** engineered specifically for **Cloudflare Workers**, **Cloudflare Workers Static Assets**, **Cloudflare D1**, and **Cloudflare R2** — completely free-tier compatible with zero Node.js server dependency in production and zero external databases (no Supabase, Firebase, or Neon).

---

## Architecture Overview

| Layer | Technology | Binding / Location |
|---|---|---|
| Frontend SPA | React 19 + TypeScript + Vite + Tailwind CSS v4 | Built to `./dist`, served via Cloudflare Workers Static Assets (`ASSETS`) |
| Backend API | Single Cloudflare Worker (TypeScript, Web Crypto) | Entry point `worker/index.ts`, intercepts `/api/*` via `run_worker_first` |
| Relational Database | Cloudflare D1 (SQLite at the edge) | Binding `DB` · Migrations in `migrations/` |
| Image & File Storage | Cloudflare R2 | Binding `IMAGES` · Metadata & visibility stored in D1 `media_objects` |

### Free-Tier Optimizations Implemented
- **Batched D1 reads**: Public bootstrap (`GET /api/public/bootstrap`) and admin KPI overview (`GET /api/admin/dashboard`) each use a single `DB.batch()` round-trip.
- **Targeted indexes**: All frequent lookups, status filters, sorting, session token hashes, and rate-limit expiries are indexed in `migrations/0001_init.sql`.
- **Pagination**: Admin inquiries and media lists use bounded `LIMIT` / `OFFSET` pagination (`page`, `limit`, max 50).
- **Client-side image optimization**: Admin uploads are automatically resized (max 1400px) and compressed in-browser before uploading to R2, capped at 2 MB server-side.
- **Public caching & ETag revalidation**: Public read-only endpoints set `Cache-Control: public, max-age=60, stale-while-revalidate=120`, and `/api/media/:id` supports `ETag` / `304 Not Modified` to minimize R2 Class B operations.
- **Graceful quota/rate-limit handling**: D1-backed rate limiting returns HTTP `429` with `Retry-After`, and transient Cloudflare quota errors return clean localized messages without stack traces.

---

## Missing Configuration Values You Must Provide Before Production Deploy

Before deploying to Cloudflare production, supply these values manually (never committed to Git):

1. **`database_id` in `wrangler.jsonc`**: Replace `"REPLACE_WITH_YOUR_D1_DATABASE_ID"` with your real Cloudflare D1 database UUID.
2. **R2 bucket creation**: Ensure the R2 buckets `al-amal-images` (and optional preview bucket `al-amal-images-preview`) exist in your Cloudflare account, or update `bucket_name` in `wrangler.jsonc`.
3. **Worker Secret `SESSION_SECRET`**: Set via `npx wrangler secret put SESSION_SECRET` (minimum 32-character random string).
4. **Worker Secret `ADMIN_SETUP_TOKEN` (recommended)**: Set via `npx wrangler secret put ADMIN_SETUP_TOKEN` to protect the one-time initial administrator setup screen until you create your first admin account.
5. **Worker Secret or Var `APP_ORIGIN` (recommended for custom domains)**: Set to your canonical HTTPS origin (e.g., `https://al-amal.yourdomain.com`) for strict CSRF origin matching.

---

## Step 1: Connect an Existing Cloudflare D1 Database

1. Authenticate Wrangler with your Cloudflare account:
   ```bash
   npx wrangler login
   ```
2. List your existing D1 databases to find your database UUID:
   ```bash
   npx wrangler d1 list
   ```
   *(If you need to create a new D1 database instead: `npx wrangler d1 create al-amal-db`)*
3. Open `wrangler.jsonc` and replace `"REPLACE_WITH_YOUR_D1_DATABASE_ID"` with your actual UUID:
   ```jsonc
   "d1_databases": [
     {
       "binding": "DB",
       "database_name": "al-amal-db",
       "database_id": "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
       "migrations_dir": "migrations"
     }
   ]
   ```
4. Apply the SQL migrations to your remote D1 database:
   ```bash
   npx wrangler d1 migrations apply al-amal-db --remote
   ```

---

## Step 2: Create and Bind the Cloudflare R2 Bucket

1. Enable R2 in the Cloudflare Dashboard if not already enabled.
2. Create the production (and optional preview) buckets:
   ```bash
   npx wrangler r2 bucket create al-amal-images
   npx wrangler r2 bucket create al-amal-images-preview
   ```
3. Verify `wrangler.jsonc` binds the bucket as `IMAGES`:
   ```jsonc
   "r2_buckets": [
     {
       "binding": "IMAGES",
       "bucket_name": "al-amal-images",
       "preview_bucket_name": "al-amal-images-preview"
     }
   ]
   ```
4. Keep public R2 bucket access **disabled**. All uploads and downloads go securely through the Worker (`/api/admin/media` and `/api/media/:id`), which validates MIME types, extensions, binary magic bytes, file sizes, and `public`/`private` visibility stored in D1.

---

## Step 3: Local Development, Migrations, Tests & Deployment Commands

### Install dependencies
```bash
npm install
```

### Set up local Worker secrets
```bash
cp .dev.vars.example .dev.vars
# Edit .dev.vars with local development values (never commit .dev.vars)
```

### Apply D1 migrations locally (Wrangler Miniflare)
```bash
npm run cf:migrate:local
```

### Run full local Cloudflare Worker + D1 + R2 runtime (`wrangler dev`)
```bash
npm run cf:dev
```
*(For fast Vite HMR-less frontend preview with in-memory D1/R2 harness during UI development: `npm run dev`)*

### Type check frontend & Worker + run automated tests
```bash
npm run typecheck:web
npm run typecheck:worker
npm test
npm run build
```

### Set production secrets & deploy to Cloudflare Workers
```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put ADMIN_SETUP_TOKEN
npx wrangler secret put APP_ORIGIN

npm run cf:migrate:remote
npm run cf:deploy
```

---

## Step 4: Safe Initial Administrator Setup (No Default Credentials)

This application intentionally ships with **zero default admin users or passwords**.

1. After running `npm run cf:migrate:remote` and `npm run cf:deploy`, navigate to:
   `https://<your-worker-domain>/admin`
2. Because the `admins` table is empty, the app presents the one-time **إعداد مدير النظام لأول مرة (Initial Administrator Setup)** form.
3. Enter your admin display name, username, a strong password (10+ characters, uppercase, lowercase, number), and your `ADMIN_SETUP_TOKEN` (if configured).
4. Upon submission, the Worker hashes the password using Web Crypto **PBKDF2-SHA256 (100,000 iterations + per-user random salt)**, stores the admin atomically in D1, issues an `HttpOnly; Secure; SameSite=Lax` session cookie, and **permanently locks** `/api/auth/setup` (`409 Conflict` on any future attempt).

---

## Step 5: Connecting GitHub to Cloudflare Workers Builds

1. Push this repository to GitHub (confirm `.dev.vars` and `.wrangler/` are ignored by `.gitignore`).
2. In the **Cloudflare Dashboard**, go to **Workers & Pages → Create → Workers → Connect to Git**.
3. Select your GitHub repository and production branch (e.g., `main`).
4. Configure build settings:
   - **Build command**: `npm ci && npm run build`
   - **Deploy command**: `npx wrangler d1 migrations apply al-amal-db --remote && npx wrangler deploy`
   - **Root directory**: `/`
5. Under **Worker Settings → Variables and Secrets**, add:
   - `SESSION_SECRET` (Secret)
   - `ADMIN_SETUP_TOKEN` (Secret, optional after initial setup is completed)
   - `APP_ORIGIN` (Plaintext or Secret matching your live HTTPS URL)
6. Verify under **Settings → Bindings** that:
   - D1 binding `DB` points to `al-amal-db`
   - R2 binding `IMAGES` points to `al-amal-images`

---

## Deployment Checklist

- [ ] Replaced `REPLACE_WITH_YOUR_D1_DATABASE_ID` in `wrangler.jsonc` with actual D1 UUID.
- [ ] Created R2 bucket `al-amal-images` with public bucket access **disabled**.
- [ ] Configured `SESSION_SECRET`, `ADMIN_SETUP_TOKEN`, and `APP_ORIGIN` via `wrangler secret put` or Cloudflare Dashboard.
- [ ] Verified `npm run typecheck:web`, `npm run typecheck:worker`, `npm test`, and `npm run build` all pass.
- [ ] Executed `npm run cf:migrate:remote` and verified all 8 tables exist in remote D1.
- [ ] Deployed via `npm run cf:deploy` and verified `/api/health` returns `{"ok":true,"runtime":"cloudflare-workers"}`.
- [ ] Completed one-time initial administrator setup at `/admin` and verified `/api/auth/setup` returns `409` afterward.
- [ ] Tested image upload in `/admin` (Services → Add/Edit), verified `/api/media/:id` loads, and verified image replacement deletes the orphaned R2 object.
- [ ] Verified mobile responsiveness and WhatsApp inquiry links on a smartphone.

---

## Database Backup & Restore Guide (Cloudflare D1)

### Create a Logical SQL Backup
Export the full remote D1 database (schema + data) to a timestamped local SQL file:
```bash
npx wrangler d1 export al-amal-db --remote --output="backups/al-amal-backup-$(date +%Y%m%d-%H%M%S).sql"
```
*(Store backup files outside the Git repository in encrypted cloud or offline storage — never commit database backups containing customer inquiries or admin hashes.)*

### Restore from a SQL Backup
Restore into a target D1 database (recommended: test restore on a staging D1 database first):
```bash
npx wrangler d1 execute al-amal-db --remote --file="backups/al-amal-backup-YYYYMMDD-HHMMSS.sql"
```

### Point-in-Time Recovery (Cloudflare D1 Time Travel)
Cloudflare D1 supports built-in Time Travel snapshots:
```bash
# Inspect bookmark for a specific UTC timestamp
npx wrangler d1 time-travel info al-amal-db --timestamp="2026-01-15T12:00:00Z"

# Restore the database to that bookmark
npx wrangler d1 time-travel restore al-amal-db --bookmark="<BOOKMARK_ID>"
```

### Backing Up R2 Images
Because R2 object keys are indexed in D1 (`media_objects.object_key`), keep R2 bucket versioning or periodic sync via `rclone` (configured with Cloudflare R2 S3-compatible API credentials) alongside your D1 exports so object keys and binary assets stay in sync.
