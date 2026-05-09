# Portal360 — Client (Web)

Next.js workspace application for tenants: CRM, tasks, file center, marketplace integrations, settings, and more. This repo is typically deployed as the **browser-facing frontend**; it talks to the **Portal360 API** (NestJS) over `/api/*`.

## Stack

- **Next.js** 16 (App Router), **React** 19, **TypeScript**
- **TanStack Query**, **Zustand**, **Tailwind CSS** 4, **Framer Motion**
- API calls use same-origin **`/api/...`** in the browser; Next rewrites those to the backend (see `next.config.ts`).

## Requirements

- **Node.js** 20+
- Running **portal360-backend** (or a reachable API) for authenticated features

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create **`.env.local`** (see below). Ensure the backend is running (default local API: `http://127.0.0.1:8080`).

3. Start the dev server:

   ```bash
   npm run dev
   ```

   App: [http://localhost:3000](http://localhost:3000)

### Environment variables

| Variable | Purpose |
|----------|---------|
| `NEXT_PUBLIC_BACKEND_URL` | Origin of the Nest API **without** trailing slash (e.g. `http://127.0.0.1:8080`). Used for dev rewrites and SSR. |
| `BACKEND_URL` | Optional override (build / server). |
| `NEXT_PUBLIC_API_BASE_URL` | Optional alias for the same origin. |

If unset in development, rewrites default to `http://127.0.0.1:8080`. In production builds, set **`NEXT_PUBLIC_BACKEND_URL`** (or your deployment’s equivalent) to your real API URL.

Do **not** commit secrets; use `.env.local` (gitignored).

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Dev server on port **3000** |
| `npm run build` | Production build |
| `npm run start` | Start production server (`PORT` env supported, default 3000) |
| `npm run lint` | ESLint |

## Project layout (high level)

- `app/` — routes (e.g. `/crm`, `/settings`, `/import`, public invite pages under `/crm/client-invite`, `/crm/entity-invite`)
- `components/` — UI (CRM hub, wizards, portal shell, settings hub, import modals)
- `hooks/` — data fetching and session helpers
- `lib/` — API client, CRM types, backend origin resolution

## Related repositories

- **API:** [portal360-server](https://github.com/360SaaS/portal360-server) (NestJS + Prisma)
- **SaaS admin UI:** [Portal360-SaaSAdminFE](https://github.com/360SaaS/Portal360-SaaSAdminFE) (separate Next app)

## Deployment notes

- Set **`NEXT_PUBLIC_BACKEND_URL`** (and any other `NEXT_PUBLIC_*` vars) in your host (e.g. Azure App Service **Application settings**).
- Ensure the API **`CORS_ORIGIN`** includes your frontend origin if the browser ever calls the API directly; same-origin `/api` rewrites avoid CORS for typical Next deployments.
- If Azure **OneDeploy** returns **409 Conflict**, wait for any in-flight deployment to finish or avoid concurrent deploy jobs.

## License

Private / internal — see organization policy.
