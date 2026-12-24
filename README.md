# Homestay Management SaaS

Separate FE (Next.js) and BE (Express + Prisma) codebases, designed to connect to an existing MySQL container named `mysql-db`.

## Architecture
- FE: Next.js App Router, Bootstrap 5, browser-side API client.
- BE: Express REST API, Prisma ORM, JWT authentication, tenant-scoped data.
- DB: existing MySQL container on external Docker network `backend-net`.

## Prerequisites
- Docker / Docker Compose
- Existing MySQL container attached to the external network `backend-net`
- MySQL database `appdb`, user `appuser`, and password configured in `.env`

Create the shared network if it does not exist:
```bash
docker network create backend-net
```
Ensure the MySQL container is connected:
```bash
docker network connect backend-net mysql-db
```
If it is already connected, Docker may report that it is already connected.

## Start
1. Copy `BE/.env.example` to `BE/.env` and set `DB_PASSWORD`, `DATABASE_URL`, and a strong `JWT_SECRET` (use the same password as your existing MySQL user).
2. Configure `FE/.env.local` or pass `NEXT_PUBLIC_API_URL` at build time.
3. From the project root:
```bash
docker compose up --build -d
```
4. Create the database tables from the Prisma schema and seed demo data:
```bash
docker compose exec be npx prisma db push
docker compose exec be npm run seed
```
5. Open http://localhost:3000

Default seeded platform admin:
- Email: `admin@homestay.local`
- Password: `ChangeMe123!`

Change this password immediately. Seed creates a demo tenant and tenant admin too:
- Tenant admin: `owner@demo.homestay.local`
- Password: `ChangeMe123!`

## Separate deployments
FE and BE each have their own Dockerfile and can be built/deployed independently. The root compose file is provided for convenient local orchestration. Both containers join the existing external `backend-net`. FE talks to BE through the browser-facing API URL; do not use a Docker-only hostname in `NEXT_PUBLIC_API_URL` for browser requests.

## Customer and admin workflows
- Customer-facing tenant sites use `/stay/<tenant-slug>` (for example, `/stay/demo-homestay`). They list active properties and rooms and let visitors search dates and submit booking requests without an account.
- Customer requests are created as `PENDING`; tenant admins and managers can accept or decline them from **Bookings**. Availability excludes pending, confirmed, and checked-in bookings.
- Tenant staff manage properties, rooms, guest records, and manually-created bookings in their workspace. The tenant customer-site URL is available in the workspace sidebar.
- Platform admins sign in with the seeded platform account and use **Tenants** to create tenant owners, enable/disable tenant workspaces, and update customer-site branding and URL slugs.
- Tenant admins and managers can upload a site logo and cover image from **Website**, plus one image per property and room. JPEG, PNG, and WebP files up to 5 MB are supported; uploads are stored in the `uploads_data` Docker volume.
- When upgrading an existing deployment, run `docker compose exec be npx prisma db push` to add the new image URL fields. Back up `uploads_data` along with the database.

## Important production work
Before public production use, configure HTTPS, strong secrets, backups, rate limiting, email delivery, payment provider integration, audit logging, monitoring, and a proper domain/subdomain routing strategy. This is a functional MVP foundation, not a certified payment or accounting system.

### If you change backend code (BE)
For changes to routes, controllers, middleware, or services:

```bash
docker compose restart be
```


### If you change frontend code (FE)

```bash
docker compose restart fe
```


### If you change dependencies or Docker configuration
#### Rebuild the containers:

```bash
docker compose up -d --build
```

### To rebuild only one service:

```bash
docker compose up -d --build be
```

or

```bash
docker compose up -d --build fe
```


### If you change Prisma schema
Run:

```bash
docker compose exec be npx prisma db push
docker compose exec be npx prisma generate
docker compose restart be
```

### View logs
Backend:

```bash
docker compose logs -f be
```

Frontend:

```bash
docker compose logs -f fe
```