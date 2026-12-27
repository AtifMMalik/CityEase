# PRD: CivicPlus, a Good Citizen E-Governance Platform

## 0. Instructions for the building agent
- Build the whole project described here. Follow the phases in section 11 in order.
- After each phase, run the app and tests, fix failures, then continue. Do not stop to ask questions; record assumptions in `DECISIONS.md`.
- No paid services or keys. Every external service sits behind an adapter with a working local or mock version.
- No placeholder screens, dead buttons or TODOs in scope.
- Done means section 12 passes.

## 1. Product
**Problem:** citizens use scattered channels to report problems, rarely see progress, and get local warnings late.

**Solution:** one installable citizen app, one government dashboard, one integration API.

**Goals:** report an issue in under 30 seconds; every report has a tracking ID and visible status; relevant alerts reach only affected people.

**Out of scope (v1):** payments, native apps, real government ID login, AI classification, multiple languages (keep strings in one file so they can be added).

**Important:** this does not replace emergency services. Every crime and emergency screen shows a "Call 112" button.

## 2. Roles
| Role | Access |
|---|---|
| Citizen | Own reports, alerts, profile |
| Super admin | Everything: departments, users, zones, API keys |
| Department officer | Reports assigned to their department |
| Police officer | Crime reports in their jurisdiction |
| Vigilance officer | Bribery reports only |
| Municipal officer | Garbage and civic reports in their wards |
| Dispatcher (hospital/control room) | Create and monitor corridors |
| Ambulance driver | Driver mode for assigned corridor |

Enforce access on the server, not only in the UI. Super admin views of bribery reports are audit-logged.

## 3. Citizen app (React PWA, mobile first)
Bottom navigation: Home, My Reports, Alerts, Profile. Global search covers services, own reports (by ID or text) and active alerts. Home shows active alerts, four service tiles, recent reports.

**Auth:** phone + OTP (mock provider; OTP printed to server log in dev).

### 3.1 Grievance
Category, title, description, up to 3 photos, auto location with a draggable pin. Status: Submitted → Acknowledged → In Progress → Resolved (or Rejected with reason). Two-way message thread. After resolution: rate 1–5 or reopen within 7 days.

### 3.2 SafeReport (crime and corruption)
- Types: Hit and run, Fight, Theft, Harassment, Other, Bribery.
- One tap on a type opens the camera; location and time attach automatically; text optional; then Send. Video limit 30 s / 25 MB.
- Crime goes to the police station whose jurisdiction polygon contains the point.
- Bribery goes only to Vigilance, never police, with an "anonymous to officers" option. Extra fields: office, amount demanded (optional).
- No public feed or public map of individual crime reports.

### 3.3 CleanSpot (garbage)
Photo and auto location, optional note, send. Routed by ward polygon. If an open report exists within 30 m, offer "Me too" instead of a duplicate. Resolution requires an "after" photo.

### 3.4 Green Corridor
- Citizens only receive alerts: full-screen banner, sound, vibration, "Ambulance approaching, about N s. Give way."
- Driver mode: assigned driver sees the route, taps Start/End, screen kept awake (Wake Lock API).

### 3.5 Alerts
One inbox for power shutdown, weather, corridor and report updates. Filter by type. Severity: Info, Warning, Emergency.

## 4. Green corridor logic
1. Dispatcher picks start and destination; routing adapter returns route alternatives; dispatcher selects one and assigns a driver.
2. While active, the driver app POSTs location every 10 s.
3. Server snaps the point to the route and computes `lookAhead = max(500 m, speed × 120 s)`. A 500 m radius alone gives only about 45 s warning at 40 km/h, so the look-ahead is what delivers the 2-minute notice.
4. Alert zone = the route segment from the ambulance to `lookAhead`, buffered by 100 m each side. Also include anyone within 500 m of the ambulance who is near the route ahead.
5. Query users whose location is inside the zone and under 60 s old (`$geoWithin`). Alert each user once per corridor.
6. Deliver by Socket.IO (long-polling fallback) when the app is open, and Web Push otherwise.
7. Driver silent for 30 s: mark "Signal lost" and pause alerts. Off route by more than 100 m: recalculate. Auto-end within 100 m of destination.

**PWA limits (state these in the UI and README):** a PWA cannot reliably track location in the background, so users with the app closed may have stale locations. Push delivery is not guaranteed. On iOS, push needs the app added to the Home Screen. Universal coverage would need a native app or cell broadcast.

Include a **simulator** (script and dashboard button) that drives an ambulance along a route past fake users.

## 5. Government dashboard (same repo, desktop first)
Sidebar: Overview, Reports, Corridors, Map & Heatmaps, Alerts, Departments, Users, API Access, Audit Log.

- **Overview:** open, resolved, average resolution time, overdue; trend line, category bars, recent activity.
- **Reports:** filterable table, detail drawer with media and map, reply, change status, assign, forward by email with attachments or secure links, internal notes.
- **Heatmaps:** garbage, crime, grievances; date and category filters. Crime layer restricted to police and super admin.
- **Corridors:** create, choose route, live tracking, alerted-user count, end.
- **Alerts:** compose, draw area on map, set severity and expiry.
- **Automated alerts:** citizen notified on status change and reply; officers on new report; escalation when not acknowledged in 24 h (crime: 10 min).
- **Departments:** contacts, emails, category routing, jurisdiction polygons.

## 6. Integration API (`/api/v1/gov`)
Auth: per-department API key (hashed, scoped, revocable). Rate limited. OpenAPI docs at `/api/docs`.

| Method | Path | Purpose |
|---|---|---|
| GET | /reports | Filter by type, status, date; paginated |
| GET | /reports/:id | Detail with signed media links |
| PATCH | /reports/:id/status | Update status |
| POST | /reports/:id/messages | Reply to citizen |
| POST | /alerts | Publish power or other alert |
| POST | /corridors | Create corridor |
| POST | /corridors/:id/location | Push ambulance GPS |
| PATCH | /corridors/:id | Start or end |
| POST | /webhooks | Register a callback |

Webhooks (`report.created`, `report.updated`, `corridor.started`, `corridor.ended`) are HMAC-signed with 3 retries. A key sees only its department's data.

## 7. Tech stack
- **Frontend:** React + Vite, React Router, Context API, Tailwind, vite-plugin-pwa, react-leaflet with OpenStreetMap, leaflet.heat, Recharts, lucide-react, axios, Socket.IO client, react-hook-form.
- **Backend:** Node, Express, MongoDB + Mongoose, Socket.IO, JWT, bcrypt, zod, multer, web-push, nodemailer, node-cron, helmet, express-rate-limit, swagger-ui-express, turf.
- **Adapters:** routing (OSRM demo server for development only, with a stored fallback route), weather (Open-Meteo, check its usage terms before real deployment), SMS (mock), email (console in dev), storage (local disk).

```
/client   src/{citizen,admin,shared,context,api}
/server   src/{models,routes,services,adapters,middleware,jobs,sockets}
/scripts  seed.js, simulate-ambulance.js
docker-compose.yml  .env.example  README.md
```
One client app, with `/` for citizens and `/admin` for officials, lazy loaded.

## 8. Data models
All locations are GeoJSON `[lng, lat]` with `2dsphere` indexes.

- **User:** name, phone, email, passwordHash, role, departmentId, lastLocation, lastLocationAt, pushSubscriptions
- **Department:** name, type, emails, contacts, categories, jurisdiction (Polygon), escalationMinutes
- **Report:** trackingId, type (grievance/crime/bribery/garbage), category, title, description, media, location, address, citizenId, anonymous, departmentId, status, history, supporters, rating
- **Message:** reportId, senderId, body, internal
- **Alert:** type, severity, title, body, area, startsAt, expiresAt
- **Corridor:** origin, destination, route (LineString), driverId, status, currentLocation, speed, lastPingAt, alertedUserIds
- **ApiKey:** departmentId, hash, prefix, scopes, revoked
- **Webhook**, **AuditLog**

## 9. Non-functional
- **Security:** validate all input; check MIME type and size; media served only through authorised, expiring links; strip file metadata; rate limit OTP and reports.
- **Privacy:** ask location consent with a reason; keep only the last location, expiring after 1 hour unless a driver is on duty; hide anonymous reporters in UI and API.
- **Reliability:** queue failed report uploads offline and retry, showing "Not sent yet" clearly.
- **Accessibility:** WCAG AA contrast, 44 px targets, labels on all controls.
- **Performance:** app usable within 3 s on 4G; compress images on device.

## 10. UI system
Primary `#0B3D5C`, accent `#0F9D8A`, warning `#E8A317`, emergency `#D64045`, background `#F7F9FA`, text `#17202A`. Inter font, 8 px spacing grid, 8 px radius, line icons. Red is reserved for emergencies. One primary action per screen. Loading, empty and error states everywhere.

## 11. Build phases
1. Scaffold, Docker, env, seed script, auth and roles.
2. Report engine shared by grievance, crime and garbage, with routing by polygon.
3. Citizen PWA screens.
4. Dashboard: reports, replies, forwarding, departments.
5. Alerts, push, Socket.IO, weather job, escalations.
6. Green corridor and simulator.
7. Charts and heatmaps.
8. Integration API, webhooks, OpenAPI.
9. Tests, accessibility pass, README.

**Seed data:** demo login for every role, 4 departments with polygons, 200 reports over 90 days, 2 alerts, 1 demo route. City centre set by `.env`.

## 12. Acceptance tests
- [ ] `docker compose up` and seed give a working system.
- [ ] A garbage photo report appears for the correct ward officer.
- [ ] A bribery report is invisible to police, including via API.
- [ ] Anonymous reporter identity is never returned to officers.
- [ ] In the simulation, users ahead on the route are alerted once; users behind or far away are not.
- [ ] Status changes notify the citizen.
- [ ] An API key cannot read another department's reports.
- [ ] The PWA installs and shows its offline state.
- [ ] Automated tests cover auth, routing, permissions and corridor geometry.
