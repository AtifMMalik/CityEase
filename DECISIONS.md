# Architectural & Implementation Decisions

1. **Repository Layout**: The workspace already had a Vite + React 19 project initialized at the root (`src/`, `vite.config.js`, `package.json`). To keep the existing setup seamless and zero-friction, the React PWA client lives at the root (`src/{citizen,admin,shared,context,api}`), the Express + MongoDB + Socket.IO backend lives in `/server`, and helper scripts live in `/scripts`.
2. **Database**: Uses MongoDB + Mongoose with `2dsphere` GeoJSON `[lng, lat]` indexes everywhere. `docker-compose.yml` provisions MongoDB 7 alongside the server and client.
3. **Password Hashing**: Uses `bcryptjs` (pure JS) rather than native `bcrypt` to ensure zero native compilation issues across macOS/Linux/Docker.
4. **Media Sanitization**: Images are compressed on the client via HTML5 Canvas (which strips EXIF/GPS metadata automatically), and the server performs MIME/magic-byte validation plus a JPEG APP1/EXIF segment stripper before saving to local disk (`server/uploads/`). Media is served solely through HMAC-signed expiring URLs (`/api/media/:filename?token=...&exp=...`).
5. **External Adapters**:
   - Routing calls the OSRM demo server (`router.project-osrm.org`) for development with a built-in deterministic fallback returning 2–3 alternative routes around the city center.
   - Weather calls Open-Meteo with a mock fallback when offline or disabled.
   - SMS uses a mock adapter that prints OTPs and alerts cleanly to server logs (and returns `devOtp` in non-production responses so local demos work seamlessly).
   - Email uses a console/log adapter in dev (SMTP configurable via `.env`).
6. **Web Push VAPID Keys**: If `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` are empty in development, the server auto-generates and persists a pair in `server/.vapid.json` so Web Push works out of the box without manual key setup.
7. **Green Corridor Speed Units**: `speed` in corridor location pings is meters per second (m/s). `lookAhead = max(500, speed * 120)`. Users behind the ambulance are excluded by computing the forward route slice from the snapped ambulance position ahead (`lineSliceAlong`), plus checking proximity ahead of the ambulance heading within 500 m.
8. **Express 5 Compatibility**: Express 5 is used; all error handlers and wildcard fallbacks use Express 5 syntax (no bare `*` string routes).
9. **Testing**: Automated backend tests use Node's built-in `node:test` runner and `node:assert/strict` with a temporary local `mongod` instance (or `TEST_MONGODB_URI`), covering auth, RBAC, polygon routing, bribery isolation, anonymity stripping, API key scoping, and Green Corridor geometry.
10. **Localization Readiness**: All citizen-facing UI copy lives in `src/shared/strings.js`.
11. **Demo Credentials**: `scripts/seed.js` seeds one demo account for every role (8 roles) plus 10 simulated nearby citizens positioned ahead/behind/far from the demo ambulance route so judges can test Green Corridor alerting immediately.
