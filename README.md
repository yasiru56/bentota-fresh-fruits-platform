# Bentota Fresh Fruits — Platform

A wholesale fruit ordering platform: a public shop, a checkout, and an admin panel
for orders, products, photos, delivery areas, settings and staff.

I built the first version of this shop on Vercel + Supabase. This repo is a new
version with **its own backend**, so I can run every part myself and use it to
learn DevOps: Docker, CI/CD, AWS and Kubernetes.

## Architecture

```
Browser ──► web (Next.js 16) ──► api (Node.js + Fastify) ──► PostgreSQL
              port 3000              port 4000                  port 5432
                                         └──► photo storage (local disk)
```

| Part | What it does | Main tools |
| --- | --- | --- |
| `apps/web` | Shop pages, cart, checkout, admin panel. Calls the API **only from the server**, so the API stays private. Photos are served through `/media/...`. | Next.js 16, React 19, Tailwind 4, zod |
| `apps/api` | All business rules: prices, stock, delivery rules, orders, logins, photos, emails. | Node.js 26, TypeScript, Fastify 5, pg, zod |
| PostgreSQL | All data. Plain SQL migrations in `apps/api/migrations`. | PostgreSQL 16 |

Some design choices:

- **Config comes from environment variables**, checked at start-up (12-factor app).
  The same build runs on a laptop, in Docker or in the cloud.
- **Health checks:** `GET /health/live` (the process is up) and `GET /health/ready`
  (the database and storage work). Ready for Docker and Kubernetes probes.
- **Logs are JSON** with a request id, and passwords and tokens are hidden.
- **Graceful shutdown:** on `SIGTERM` the API finishes open requests and closes
  the database pool.
- **Logins:** passwords are hashed with scrypt. Sessions are random tokens; only
  their SHA-256 hash is stored. The web app keeps the token in an httpOnly cookie.
- **Photos** sit behind a small storage interface. Today it saves to disk; later
  it can save to Amazon S3 without changing the routes.

## Run it locally

You need **Node.js 26** and **PostgreSQL 16**. The easiest way to get PostgreSQL:

```bash
docker run -d --name bff-db -p 5432:5432 \
  -e POSTGRES_USER=bff -e POSTGRES_PASSWORD=bff -e POSTGRES_DB=bff postgres:16
```

**1. API**

```bash
cd apps/api
cp .env.example .env      # then check the values
npm ci
npm run seed              # creates the tables and sample data + an admin login
npm run dev               # http://localhost:4000
```

To load the real shop products and photos instead of sample data, run
`npm run migrate` and then `DEMO_PRICES=true npm run content:load`.

**2. Web**

```bash
cd apps/web
cp .env.example .env.local
npm ci
npm run dev               # http://localhost:3000  (admin: /admin)
```

## Tests and checks

| Where | Command | What it checks |
| --- | --- | --- |
| api | `npm run typecheck`, `npm run lint`, `npm run format:check` | Types, code rules, formatting |
| api | `npm test` | Business rules (unit tests) |
| api | `npm run test:integration` | Every route against a real PostgreSQL (needs `TEST_DATABASE_URL`, e.g. a `bff_test` database: `docker exec bff-db createdb -U bff bff_test`) |
| web | `npm run typecheck`, `npm run lint`, `npm test` | Types, code rules, unit tests |
| web | `npm run test:e2e` | Real browser tests: shop, checkout, admin, accessibility (the API must be running on fresh seed data) |

## Known limits

- The Next.js data cache lives in the memory and disk of **one** web server.
  With several copies (for example in Kubernetes), a change in the admin panel
  refreshes only the copy that handled it, until the cache time runs out.
- Photos are on local disk, so the API needs a persistent volume (or S3 later).
- Emails are only logged unless `SMTP_URL` is set.

## DevOps roadmap for this repo

- [ ] Dockerfiles for `api` and `web` (multi-stage, non-root user)
- [ ] Docker Compose: web + api + PostgreSQL with one command
- [ ] GitHub Actions CI: lint, tests, build images on every pull request
- [ ] Push images to a registry and deploy to AWS
- [ ] Kubernetes manifests, health probes, scaling
- [ ] Monitoring and alerts
