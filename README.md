# ecc-admin — ON-SET Back-office

Internal moderation & operations console for ON-SET. Next.js (App Router) +
Ant Design + TanStack Query, talking **only** to `/v1/admin/**` on the
`ecc-backend` API. Nothing here is shared with the mobile app.

Plan of record: `../.planning/admin-backoffice-MVP-plan.md`.

## Run locally

Prereqs: Node 20+, yarn 1.x, the backend running on `:3000` with a seeded dev
admin (`cd ../ecc-backend && pnpm db:seed` — requires `SEED_ADMIN_PASSWORD` in
its `.env`).

```bash
yarn install
cp .env.example .env.local      # NEXT_PUBLIC_ONSET_API_BASE_URL=http://localhost:3000/v1
yarn dev                        # http://localhost:3001
```

Dev sign-in: `admin@onset.dev` / the value of `SEED_ADMIN_PASSWORD`.
Production admins are created with `pnpm admin:create` in the backend — there
is no self-serve path.

> The env var is deliberately product-prefixed: a generic
> `NEXT_PUBLIC_API_BASE_URL` exported by another project's shell profile would
> win over `.env.local` and point this app at the wrong backend.

## Scripts

| Script | What |
|---|---|
| `yarn dev` / `yarn build` / `yarn start` | Next on port 3001 |
| `yarn test` | Vitest unit tests (`src/**/*.spec.ts(x)`) |
| `yarn test:e2e` | Playwright smoke tests (`e2e/`) against the running stack, using system Chrome |
| `yarn typecheck` / `yarn lint` / `yarn format` | tsc / ESLint / Prettier |
| `yarn sync:shared` | Re-copy the shared contracts from `../ecc-backend/src/shared` (see below) |
| `yarn build:worker` / `yarn preview` / `yarn deploy` | OpenNext build for Cloudflare Workers / run it locally / build and `wrangler deploy` |

## Deploy

Production is the Worker `on-set-admin` at `https://admin.on-set.app` (OpenNext on Cloudflare
Workers, `wrangler.jsonc`). `.github/workflows/deploy.yml` deploys every push to `main` and
then checks that `/login` answers 200. It needs the repository secret `CLOUDFLARE_API_TOKEN`
with **Workers Scripts: Edit** (account) and **Workers Routes: Edit** and **DNS: Edit** (zone
`on-set.app`). By hand:

```bash
NEXT_PUBLIC_ONSET_API_BASE_URL=https://api.on-set.app/v1 CLOUDFLARE_API_TOKEN=… yarn deploy
```

Production builds send a CSP, HSTS, `X-Frame-Options: DENY`, `nosniff` and a referrer policy
(`src/lib/securityHeaders.ts`); `next dev` sends none.

## Layout

```
src/
  app/                 routes: /login, and the (admin) group → /projects, /verifications, /reports
  api/                 one hooks file per resource (auth.ts, projects.ts, …) — TanStack Query over apiRequest
  components/layout/   Authentication (client gate) + AppShell (antd Layout, sidebar, header)
  components/providers AppProviders: QueryClient, antd ConfigProvider (+dark mode), Toaster
  lib/                 api.ts (fetch + Bearer + de-duplicated refresh-on-401 + ApiError), env.ts, queryClient.ts
  stores/              zustand: session (TokenPair, localStorage), darkMode
  shared/              VERBATIM mirror of the backend contracts — never edit by hand
e2e/                   Playwright smoke tests
```

### Shared contracts

`src/shared/**` is copied from `ecc-backend/src/shared` by `yarn sync:shared`
(zod 3, same major as the backend, so files copy unchanged). Change the
backend, re-run the sync. The list of mirrored files lives in
`scripts/sync-shared.sh` — keep it to what `/v1/admin/**` actually uses.

Exception, for now: the talent referral program's admin DTOs
(`docs/referral/CONTRACT.md` §2 and §7) are typed locally in
`src/lib/referrals.ts`, because the backend's `src/shared` referral files did
not exist when the admin screens were built. Once they land, add them to the
sync list and re-export them from `src/lib/referrals.ts`.

### Auth model

Email + password → `POST /v1/admin/auth/login` → `TokenPair` (10-minute access,
12-hour refresh, admin-only). The pair is kept in `localStorage`
(`ecc-admin.session.v1`); `apiRequest` refreshes once on 401 via
`/v1/admin/auth/refresh` (de-duplicated across concurrent calls) and clears
the session if that fails. Sign-out calls `/v1/admin/auth/logout`, which
revokes the whole refresh family server-side. `<Authentication>` is a
client-side gate only — the API's `RolesGuard` is the real enforcement.
