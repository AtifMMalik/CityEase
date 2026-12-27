# CityEase — Good Citizen E-Governance Platform

CityEase unifies citizen issue reporting, emergency safety workflows, municipal operations, Green Corridor ambulance alerts, and a scoped government integration API inside one clean, zero-paid-keys codebase.

> **Emergency Notice:** CityEase does not replace emergency services. Every crime and emergency screen displays a prominent **Call 112** button.

## What's Inside

- **Citizen PWA (`/`)** — Mobile-first React + Vite + Tailwind + `vite-plugin-pwa`:
  - Bottom navigation: **Home**, **My Reports**, **Alerts**, **Profile** + global search
  - **Grievance:** category, title, description, up to 3 compressed photos (client-side EXIF stripping), draggable OpenStreetMap pin, two-way thread, 1–5 rating, reopen within 7 days
  - **SafeReport:** one-tap camera launch, prominent Call 112, video limit 30 s / 25 MB, crime routed by police polygon, **bribery routed strictly to Vigilance** with anonymous-to-officers toggle, extra office & amount fields, zero public crime map/feed
  - **CleanSpot:** photo + auto location, ward polygon routing, **30 m duplicate check** offering **"Me too"**, resolution requires an **"after"** photo
  - **Green Corridor:** full-screen emergency alert banner with audio tone & vibration; **Driver Mode** with Wake Lock API and 10 s GPS pings
  - **Offline queue:** failed report uploads save locally, show **"Not sent yet"**, and retry automatically when online
- **Government Dashboard (`/admin`, lazy-loaded)** — Desktop-first sidebar console:
  - **Overview:** KPI cards, 30-day Recharts trend line, category bars, recent activity
  - **Reports:** filterable table, slide-over detail drawer, status updates, officer assignment, email forwarding with expiring signed links, internal notes
  - **Corridors:** create corridor with route alternatives, live tracking map with look-ahead buffer polygon, alerted citizen count, **Run Simulation** button
  - **Map & Heatmaps:** `leaflet.heat` layers + jurisdiction polygons (**crime layer restricted to Police & Super Admin**)
  - **Alerts:** compose alerts, click-to-draw polygon area on map, expiry & severity
  - **Departments, Users, API Access, Audit Log** (Super Admin views of bribery reports are audit-logged)
- **Integration API (`/api/v1/gov`) & OpenAPI (`/api/docs`)**
  - Department-scoped hashed API keys, rate limiting, all 9 endpoints, HMAC-SHA256 webhooks with 3 retries

## Quick Start (Docker Compose)

```bash
cp .env.example .env
docker compose up --build -d
docker compose exec server node ../scripts/seed.js
```

- Citizen App: http://localhost:5173
- Gov Dashboard: http://localhost:5173/admin
- API & OpenAPI Docs: http://localhost:4000/api/docs

## Quick Start (Local Development)

Requires Node.js 20+ and MongoDB running locally (default `mongodb://127.0.0.1:27017/cityease`).

```bash
cp .env.example .env
npm install --legacy-peer-deps
npm --prefix server install
npm run seed
```

Run backend & frontend in separate terminals:

```bash
npm run dev:server   # Express + Socket.IO on :4000
npm run dev          # Vite PWA on :5173 (proxies /api & /socket.io)
```

Simulate an ambulance moving along the seeded corridor:

```bash
npm run simulate
```

Run automated tests & build:

```bash
npm run test:server
npm run build
```

## Demo Login Accounts

| Role | Email / Phone | Password / Auth |
|---|---|---|
| Citizen | `+919876543210` | OTP (logged in server console + dev hint) |
| Super Admin | `admin@cityease.gov` | `CityEase@123` |
| Police Officer | `police@cityease.gov` | `CityEase@123` |
| Vigilance Officer | `vigilance@cityease.gov` | `CityEase@123` |
| Municipal Officer (Ward 1) | `ward1@cityease.gov` | `CityEase@123` |
| Department Officer (Ward 2) | `officer@cityease.gov` | `CityEase@123` |
| Dispatcher | `dispatcher@cityease.gov` | `CityEase@123` |
| Ambulance Driver | `driver@cityease.gov` | `CityEase@123` |

`npm run seed` also prints two demo department-scoped API keys for testing `/api/v1/gov`.

## PWA Limitations

A Progressive Web App (PWA) cannot reliably track GPS in the background when the browser or app is closed, so citizens who have not opened the app recently may have stale locations. Web Push delivery is best-effort and not guaranteed on all networks or power-saving modes. On iOS, Web Push requires adding CityEase to the Home Screen. Universal emergency broadcast coverage would require a native mobile app or carrier cell broadcast.

## External Adapters (No Paid Keys)

- **Routing:** OSRM public demo server (development only) with deterministic multi-route fallback
- **Weather:** Open-Meteo (check usage terms before production deployment) with mock fallback
- **SMS:** Mock console adapter (prints OTP to server log)
- **Email:** Console JSON transport in dev (configure SMTP vars in `.env` for production)
- **Storage:** Local disk (`server/uploads/`), served exclusively through expiring HMAC-signed URLs

See [DECISIONS.md](DECISIONS.md) for architectural notes.
