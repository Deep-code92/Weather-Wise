# WeatherWise — implementation plan

## Product and architecture

Build a responsive, single-page weather companion in the initialized React/TypeScript + Express/tRPC + Drizzle/Postgres project. The UI accepts a place name or device coordinates; geocoding and weather calls are performed by the server through Open-Meteo's public geocoding and forecast APIs. No provider key is required or exposed. Current readings and up to seven daily forecast entries are normalized on the server and returned with provider attribution, retrieval time, and explicit error handling. Recommendations are deterministic guidance derived from temperature, precipitation probability, wind, and weather code—not medical advice or guaranteed forecasts. Show clothing, meal/drink, and activity ideas with caveats appropriate to weather.

The managed MySQL database stores saved places and lightweight preferences, using additive Drizzle schema/migrations. No account is required for the core experience. A random, high-entropy browser visitor token scopes saved-place records; the backend validates its format, never treats it as an identity credential, rate-limits it, and stores no precise location history by default. Device coordinates are used only on explicit user action and are not automatically saved. Forecast and geocoding requests have timeouts, bounded input, and upstream error handling. The provider owns weather-source accuracy; present its attribution and timestamps rather than claiming certainty.

## Project structure

- `client/src/pages/Home.tsx`: search/location controls, current conditions, forecast, recommendation cards, saved places and preference controls.
- `client/src/index.css`: WeatherWise design system, responsive layout and motion/accessibility states.
- `server/routers.ts`: validated public tRPC procedures for geocoding, forecast retrieval, saved places and preferences.
- `server/weather.ts`: server-only Open-Meteo adapters, normalization, timeout and upstream response checks.
- `server/db.ts` and `drizzle/schema.ts`: database query helpers and durable saved-place/preferences tables; retain the starter's idle-safe MySQL pool.
- `drizzle/`: committed migration history.
- `public/manus-routes.json`: route manifest for the single `/` page.
- `worker/index.ts` and `wrangler.jsonc`: Cloudflare Worker entry using Cloudflare's Node HTTP adapter for the existing Express/tRPC app, plus Vite static-asset serving and SPA fallback. Neon remains the persistent Postgres provider through the server-only `DATABASE_URL` secret; Cloudflare's simple dashboard uploader is not used because this app requires a build.

## Design

Three possible visual directions (tail-sampled probabilities): **Alpine field journal** (<0.10), **Sunlit editorial dashboard** (<0.10), **Night-flight instrument panel** (<0.10). Choose **Sunlit editorial dashboard**: a calm, tactile forecast desk with ivory canvas, deep ink, and a distinctive weather-chartreuse accent.

- **Design Movement:** Contemporary Swiss editorial information design, softened with analog field-note details.
- **Core Principles:** Weather first; recommendations immediately actionable; generous legibility; progressive detail rather than information overload.
- **Color Philosophy:** Warm paper neutral grounds the experience; ink provides reliable contrast; chartreuse is a unique signal for live/selected conditions; muted sky blue and terracotta communicate atmospheric data without relying on color alone.
- **Layout Paradigm:** Asymmetric magazine spread: a dominant current-conditions panel anchors the left on desktop, a narrow rail carries location and saved places, and forecast/recommendation bands flow below. Single-column mobile flow.
- **Signature Elements:** Oversized temperature numerals; tiny forecast timeline bars; rounded weather-condition glyphs paired with explicit labels.
- **Interaction Philosophy:** Search is forgiving and keyboard-friendly; device location is explicit consent; saved places are one tap; data-refresh status is always visible.
- **Animation:** Short 160–220ms fades and slight rises for result transitions; subtle chart-line draw on forecast reveal; respect `prefers-reduced-motion`; avoid looping decorative motion.
- **Typography System:** Use a readable system sans for interface and a restrained serif-like system display stack for prominent temperature/headlines; tabular numerals for readings; clear semantic size hierarchy.
- **Brand Essence:** A practical weather desk for deciding how to meet the day; **clear, grounded, thoughtful**.
- **Brand Voice:** Warm, concise, useful. Examples: “A light layer will carry you through.” “Rain after lunch—keep the umbrella close.”
- **Wordmark & Logo:** “weatherwise” lowercase wordmark with a small four-ray compass/sun mark, drawn in CSS/SVG rather than default emoji.
- **Signature Brand Color:** Field chartreuse `#C5E86C`.

## Dependencies, serving and security

Use existing pinned dependencies with a pinned Wrangler CLI for deployment. Cloudflare builds the Vite static output and bundles the Worker entry. Enable `nodejs_compat` for Express and process environment support. Keep the Neon DSN as a server-side Cloudflare secret named `DATABASE_URL`. The browser calls same-origin tRPC; enforce Zod input limits, safe numeric coordinate bounds, request timeouts, no-store on weather responses, and generic error responses that do not leak upstream secrets. Provide the provider's attribution and make clear recommendations are general suggestions. No authentication or precise-location tracking is introduced.
