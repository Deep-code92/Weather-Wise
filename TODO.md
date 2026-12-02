# TODO

- [x] **Find a location and use device location**
  - The app should collect the weather data and the user gives his/her location.
  - Provide place-name search and an optional, user-initiated device-location flow; handle permission denial and unresolved locations.
  - Evidence: Open-Meteo geocoding for Reykjavik returned matching places over the live tRPC endpoint; geolocation has explicit permission and denial/error states.

- [x] **Show accurate weather for the selected place**
  - Give the accurate data of weather of that particular place.
  - Show current weather and a useful forecast, identify the selected place, show retrieval context/provider attribution, and handle unavailable or stale data without presenting invented readings.
  - Evidence: Read-only forecast endpoint returned current conditions and seven days of provider data; dashboard displays retrieval context, source attribution, stale-refresh behavior, and retry state.

- [x] **Give practical daily recommendations**
  - Tell what type of clothes the people should wear, what food will be good and etc.
  - Provide weather-informed clothing, food/drink, and activity suggestions with accessible text and sensible weather caveats.
  - Evidence: Three deterministic recommendation cards derive from current apparent temperature, precipitation and conditions; thunderstorm messaging points to local alerts and recommendations include a general-guidance caveat.

- [x] **Persist saved places and preferences securely**
  - Make it safe and secure, proper database, api, backend etc.
  - Use the managed database and server API, validate and bound requests, keep provider calls and database credentials server-side, and persist saved places/preferences without storing precise location history by default.
  - Evidence: Additive Drizzle migration created the saved-place and preference tables; read-only schema inspection confirms both; tRPC validates inputs and the managed DSN/provider requests remain server-side. Location is requested only on user action and not automatically stored.

- [x] **Deliver a complete, usable app**
  - Make a full fledge app.
  - Provide a responsive, accessible interface with loading, empty, error, and success states.
  - Evidence: Responsive dashboard and mobile layouts; loading, empty, retry, location permission, save/remove, and unit-setting flows implemented. `pnpm check`, `pnpm build`, `/api/health`, and `/manus-routes.json` verified.

- [x] **Make the app deployable on Cloudflare Workers**
  - User request: “change the code so that it can work on cloudfare.”
  - Cloudflare reported that its dashboard uploader does not support projects requiring a build and TypeScript, and directs the user to `wrangler deploy`.
  - Provide a Wrangler Worker entry that serves the Vite single-page app and routes `/api/*` to the existing Express/tRPC backend; configure Node compatibility for Express; retain Neon Postgres through the server-only `DATABASE_URL`; and provide build/deploy scripts and instructions. Do not commit database credentials.
