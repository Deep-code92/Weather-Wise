# WeatherWise — Weather & Daily Guide

React / Express / tRPC / Drizzle starter, adapted from the Sandbox web-db-user template.

- `pnpm dev`: development server; honors `PORT` (default 3000).
- `pnpm build` / `pnpm start`: build and serve `dist/index.js` and `dist/public/`.
- `pnpm db:migrate`: apply checked-in migrations. `pnpm db:push`: generate and apply new schema changes.
- `pnpm check` / `pnpm test`: types and application tests.

Start with the Webdev skill's default-template guide. Platform login, storage, payments and service contracts live in its shared references; read the relevant capability before extending its helper.

`server/_core/publicConfig.ts` exposes only named public runtime values. Private keys stay server-side. The platform serves managed `/manus-storage/` assets; the application does not register a second proxy.

Platform configuration is readable and editable through `webdev.config`. Default settings are initial values, not enforced constraints. The agent may modify the files, commands and configuration or follow the flexible guide for another stack.

## Deploy to Cloudflare Workers

The Cloudflare dashboard's quick uploader does not build this TypeScript project. Deploy it with Wrangler from the project root using Node.js 22.12 or newer:

```sh
pnpm install --frozen-lockfile
pnpm cf:typegen
pnpm check:cloudflare
pnpm cf:dev
```

The Wrangler configuration serves the Vite SPA from `dist/public` and routes `/api/trpc` to tRPC's Fetch adapter, which is compatible with the Workers request/response runtime. The ordinary Express server remains available for Node hosts. Wrangler also enables Node compatibility for the existing server-side packages. The Worker expects the existing Neon connection string at runtime as a Worker secret named `DATABASE_URL`; deployment is a separate action:

```sh
pnpm wrangler secret put DATABASE_URL
pnpm cf:deploy
```

Paste the Neon pooled connection string when Wrangler prompts for the secret. Do not commit `.dev.vars`, `.env` files, or the database URL. After deployment, check `/api/health` on the `workers.dev` URL and try searching for a city. Neon remains the Postgres provider; no Cloudflare D1 database is required.
