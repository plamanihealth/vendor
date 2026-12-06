# Plamani Backend — Contabo VPS + Coolify + Cloudflare Deployment Runbook

## Architecture Overview

- **Backend Container:** Stateless Node.js 20 + Express + TypeScript + Prisma Client container built from `/v2/backend/Dockerfile`, exposed on port `4000`.
- **Database Container (Separate Resource):** Dedicated `plamani_vendor` database inside your existing Coolify PostgreSQL instance (`postgresql-database-...` with persistent volume + scheduled `pg_dump` backups to Cloudflare R2). Connected internally via Docker network `DATABASE_URL`.
- **Edge & TLS:** Cloudflare Proxy (`Full (Strict)` SSL) → Coolify Traefik/Caddy (`https://vendor-api.plamani.com`) → Backend (`0.0.0.0:4000`). Express runs with `app.set('trust proxy', 1)`.

---

## 1. Create the `plamani_vendor` Database in Coolify PostgreSQL

SSH into your Contabo VPS (or open the PostgreSQL container terminal in Coolify) and create the dedicated database:

```bash
# Find your running Coolify PostgreSQL container name
docker ps --filter "name=postgresql"

# Create the dedicated plamani_vendor database
docker exec -it <POSTGRES_CONTAINER_NAME> psql -U postgres -c "CREATE DATABASE plamani_vendor;"
```

Recommended internal Docker network connection string format (replace credentials and container hostname with your Coolify PostgreSQL internal host):

```env
DATABASE_URL="postgresql://postgres:<DB_PASSWORD>@<POSTGRES_CONTAINER_NAME>:5432/plamani_vendor?schema=public"
```

---

## 2. Coolify Application Configuration

1. Create a **New Resource → Application** from your GitHub repository.
2. **General & Build Settings:**
   - **Base Directory:** `/v2/backend`
   - **Build Pack:** `Dockerfile`
   - **Dockerfile Location:** `/Dockerfile`
   - **Port Exposes:** `4000`
   - **Domain:** `https://vendor-api.plamani.com`
   - **Health Check Path:** `/health` (HTTP `200`, verifies PostgreSQL `SELECT 1`)
3. **Cloudflare DNS & SSL:**
   - Add an `A` record `vendor-api` pointing to your Contabo VPS IPv4 with **Proxied** enabled.
   - Set Cloudflare SSL/TLS mode to **Full (Strict)**.
4. **Required Environment Variables in Coolify:**
   - `NODE_ENV=production`
   - `PORT=4000`
   - `DATABASE_URL=postgresql://postgres:<DB_PASSWORD>@<POSTGRES_CONTAINER_NAME>:5432/plamani_vendor?schema=public`
   - `JWT_SECRET=<64-char-random-hex-secret>`
   - `JWT_REFRESH_SECRET=<64-char-random-hex-secret>` *(optional; validated for ≥32 chars if set)*
   - `JWT_EXPIRES_IN=30d`
   - `GOOGLE_WEB_CLIENT_ID=<your-web-client-id>.apps.googleusercontent.com`
   - `GOOGLE_ANDROID_CLIENT_ID=<your-android-client-id>.apps.googleusercontent.com`
   - `GOOGLE_IOS_CLIENT_ID=<your-ios-client-id>.apps.googleusercontent.com`
   - `CORS_ORIGINS=https://plamani.com,https://app.plamani.com`
5. **Deploy:** On startup, the container automatically runs `npx prisma migrate deploy && node dist/server.js`, applying all SQL migrations cleanly without destructive schema pushes.

---

## 3. Database Inspection & SSH Tunnel

### Open an SSH Tunnel from Your Local Machine

Bind local port `5433` to PostgreSQL port `5432` on your VPS (use the container's published or host-bound port if exposed on loopback):

```bash
ssh -L 5433:127.0.0.1:5432 root@<CONTABO_VPS_IP> -N
```

Then inspect with Prisma Studio or `psql` locally:

```bash
psql "postgresql://postgres:<DB_PASSWORD>@127.0.0.1:5433/plamani_vendor"
```

### Common `psql` Inspection Queries (Direct on VPS)

```bash
# Count records across core tables
docker exec -it <POSTGRES_CONTAINER_NAME> psql -U postgres -d plamani_vendor -c '
SELECT
  (SELECT COUNT(*) FROM "User") AS users,
  (SELECT COUNT(*) FROM "Vendor") AS vendors,
  (SELECT COUNT(*) FROM "CallLog") AS call_logs,
  (SELECT COUNT(*) FROM "VendorNote") AS notes;
'

# Inspect recent vendors
docker exec -it <POSTGRES_CONTAINER_NAME> psql -U postgres -d plamani_vendor -c '
SELECT id, name, "companyName", "phoneE164", "updatedAt"
FROM "Vendor"
ORDER BY "updatedAt" DESC
LIMIT 20;
'

# Check applied Prisma migrations
docker exec -it <POSTGRES_CONTAINER_NAME> psql -U postgres -d plamani_vendor -c '
SELECT migration_name, finished_at, applied_steps_count
FROM "_prisma_migrations"
ORDER BY started_at DESC;
'
```

### Cloudflare R2 Backups (`pg_dump` & Restore Verification)

Coolify runs scheduled `pg_dump` backups to your configured Cloudflare R2 bucket. To manually verify a dump or test restore:

```bash
# Manual compressed backup
docker exec <POSTGRES_CONTAINER_NAME> pg_dump -U postgres -Fc plamani_vendor > plamani_vendor_$(date +%F).dump

# Restore to a verification database
docker exec -i <POSTGRES_CONTAINER_NAME> pg_restore -U postgres -d plamani_vendor_verify < plamani_vendor_YYYY-MM-DD.dump
```
