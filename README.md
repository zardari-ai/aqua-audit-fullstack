# Aqua Audit — Full-Stack Water-Stress Dashboard

A complete React + Express edition of the Pakistan water-stress dashboard. The React
single-page app renders the audited district views; the Express API owns authentication,
role-based access, the account store, and the dashboard payload.

Earlier editions (`qoder_frontend_v2`, `qoder_frontend_v3`, `qoder_frontend_v4`) are left
untouched. This project lives entirely in `qoder_fullstack/`.

---

## Stack

| Layer      | Technology                                             |
| ---------- | ------------------------------------------------------ |
| Frontend   | React 18, React Router 6 (hash routing), Vite 5        |
| Backend    | Node 20+, Express 4, helmet, cookie-parser, dotenv     |
| Auth       | scrypt password hashes, server-side sessions, HTTP-only cookies |
| Storage    | JSON files on disk (`backend/data`)                    |
| Dev runner | npm workspaces + concurrently                          |

No native modules and no external database are required.

---

## Project structure

```
qoder_fullstack/
├─ package.json                 # workspaces, dev/build/start scripts
├─ backend/
│  ├─ package.json
│  ├─ .env                      # local environment (git-ignored)
│  ├─ .env.example              # documented template
│  ├─ data/
│  │  ├─ dashboard.json         # 83 districts + model results (served by the API)
│  │  └─ store.json             # created on first boot (users, sessions, activity)
│  └─ src/
│     ├─ server.js              # HTTP listener
│     ├─ app.js                 # Express app, middleware, production SPA serving
│     ├─ config.js              # dotenv + resolved paths
│     ├─ store.js               # JSON persistence, user rules, activity log
│     ├─ seed.js                # reset the account store to demo state
│     ├─ auth/password.js       # scrypt hash + timing-safe verify
│     ├─ middleware/
│     │  ├─ auth.js             # attachUser, requireAuth, requireAdmin
│     │  └─ rateLimit.js        # per-IP sign-in guard
│     └─ routes/
│        ├─ auth.js             # login, logout, me
│        ├─ users.js            # admin account management
│        ├─ dashboard.js        # authenticated dataset
│        └─ activity.js         # admin audit trail
└─ frontend/
   ├─ package.json
   ├─ vite.config.js            # /api proxy to the backend
   ├─ .env / .env.example
   ├─ index.html
   └─ src/
      ├─ main.jsx               # HashRouter bootstrap
      ├─ App.jsx                # auth gate + providers
      ├─ styles.css             # Aqua Audit design system
      ├─ api/client.js          # fetch wrapper with JSON + error handling
      ├─ context/               # Auth, Dashboard, Toast providers
      ├─ components/            # Layout (rail/topbar), BrandMark, BootScreen
      ├─ lib/                   # formatters, CSV export, page metadata
      └─ pages/                 # Login, Overview, Districts, Model, Audit,
                                # Planner, Data, Admin
```

The frontend uses `HashRouter` (`#/model`, `#/admin`), which matches the earlier editions:
deep links survive reloads, and the production build works from any static path.

---

## Quick start

Requirements: Node.js 20 or newer and npm 10+.

```bash
cd qoder_fullstack
npm install          # installs backend + frontend workspaces
npm run dev          # API on :4000, Vite on :5173
```

Open <http://localhost:5173>. Vite proxies `/api` to `http://localhost:4000`, so the
browser sees one origin and the session cookie works without CORS.

> This machine had no system-wide Node install, so the project was built and tested with a
> portable Node 22 runtime. If `node` is not on your PATH, either install Node 20+ or
> prepend the portable copy for the session:
>
> ```bat
> set PATH=%LOCALAPPDATA%\Temp\qoder-node\node-v22.23.5-win-x64;%PATH%
> npm run dev
> ```

### Demo accounts

Created on first boot from `backend/.env`:

| Role          | Username | Password  |
| ------------- | -------- | --------- |
| Administrator | `admin`  | `admin123`|
| Analyst       | `user`   | `user123` |

The login screen offers one-click chips for both roles. Change the `SEED_*` values before
sharing a deployment, and use **Admin → Reset demo accounts** to restore a clean state
(also available with `npm run seed` while the API is stopped).

---

## Environment configuration

### `backend/.env`

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `NODE_ENV` | `development` | Enables production static serving and CSP |
| `PORT` | `4000` | API port |
| `SESSION_TTL_HOURS` | `24` | Session lifetime |
| `COOKIE_NAME` | `aqua.sid` | Session cookie name |
| `COOKIE_SECURE` | `false` | Require HTTPS for the cookie (set `true` behind TLS) |
| `DATA_DIR` | `data` | Base data directory |
| `DASHBOARD_FILE` | `data/dashboard.json` | Dataset served to signed-in users |
| `STORE_FILE` | `data/store.json` | Users, sessions, activity |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Documented dev origin |
| `RATE_LIMIT_MAX` | `20` | Sign-in attempts per IP per window |
| `RATE_LIMIT_WINDOW_MINUTES` | `15` | Rate-limit window |
| `SEED_ADMIN_*` | `admin` / `admin123` / `System administrator` | First admin account |
| `SEED_USER_*` | `user` / `user123` / `Water analyst` | First analyst account |

### `frontend/.env`

| Variable | Default | Purpose |
| -------- | ------- | ------- |
| `VITE_API_BASE` | `/api` | Base path used by the browser for API calls |
| `VITE_PROXY_TARGET` | `http://localhost:4000` | Vite dev proxy target |
| `VITE_DEV_PORT` | `5173` | Vite dev port |
| `VITE_SHOW_DEMO` | `true` | Show the demo credential chips on login |

Copy the `.env.example` files if you clone this project elsewhere.

---

## Production

```bash
npm run build        # builds frontend/dist
npm start            # NODE_ENV=production, Express serves API + built SPA on :4000
```

Open <http://localhost:4000>. The backend serves `frontend/dist`, falls back to
`index.html` for client routes, and applies a tuned Content-Security-Policy.

Before exposing the API:

1. Set strong `SEED_*` passwords and run `npm run seed` once.
2. Terminate TLS at a reverse proxy and set `COOKIE_SECURE=true`.
3. Back up `backend/data/store.json`; it holds the accounts and sessions.
4. Keep `backend/data` outside public static paths (it already is).

---

## API reference

All responses are JSON. Errors use `{ "error": "message" }` with an appropriate status.

| Method | Path | Access | Purpose |
| ------ | ---- | ------ | ------- |
| `GET` | `/api/health` | public | Liveness check |
| `POST` | `/api/auth/login` | public | `{ username, password }` → user + session cookie |
| `POST` | `/api/auth/logout` | session | Revoke the current session |
| `GET` | `/api/auth/me` | session | Current user + session timestamps |
| `GET` | `/api/dashboard` | signed in | Full dashboard payload |
| `GET` | `/api/users` | admin | List accounts |
| `POST` | `/api/users` | admin | Create `{ name, username, role, password }` |
| `PATCH` | `/api/users/:id` | admin | `{ active: boolean }` |
| `POST` | `/api/users/:id/password` | admin | `{ password }` |
| `DELETE` | `/api/users/:id` | admin | Delete an account |
| `POST` | `/api/users/reset-demo` | admin | Restore the two demo accounts, clear activity |
| `GET` | `/api/activity?limit=50` | admin | Recent sign-ins and mutations |

Guards enforced by the API, not just the UI:

- Analysts receive `403` on every `/api/users` and `/api/activity` route.
- Administrators cannot disable or delete their own account.
- The last active administrator cannot be disabled or deleted.
- Disabling, deleting, or resetting a password revokes that user's other sessions.
- Usernames are validated (`3–24` chars: letters, numbers, dot, dash, underscore) and
  passwords must be at least 6 characters.
- Sign-in attempts are rate-limited per IP.

---

## What the dashboard shows

- 83 districts across four provinces, 136,335 point observations, 177.5M people.
- Engineered 0–100 stress index, modeled by Gradient Boosting selected through 5×5
  repeated cross-validation.
- CV RMSE 6.757 ± 0.181, MAE 4.897, R² 64.5%, Spearman 0.775.
- Reference checks in the audit: fixed 19-district holdout, province-grouped CV,
  no-rainfall sensitivity, province-mean baseline, and conformal interval coverage.
- Every page keeps the model caveats visible (engineered target, province-level rainfall).

---

## Scripts

| Command | Location | Effect |
| ------- | -------- | ------ |
| `npm run dev` | root | Run API and Vite together |
| `npm run dev:api` | root | API only (`node --watch`) |
| `npm run dev:web` | root | Vite only |
| `npm run build` | root | Production frontend build |
| `npm start` | root | Production server (Express + built SPA) |
| `npm run seed` | root | Reset the account store to demo state |
| `python verify_fullstack.py` | root | End-to-end Playwright check (see below) |

---

## Verification

`verify_fullstack.py` drives a real Chromium/Edge browser against the running dev servers.
It checks the login gate, invalid credentials, both roles, route guards, deep-link reloads,
account creation and guards, password reset, disable/enable/delete, activity logging, and
console/network cleanliness.

```bash
# terminal 1
npm run dev

# terminal 2 (Python 3 with `playwright` and a browser channel installed)
python verify_fullstack.py
```

Screenshots are written to `screenshots/` when the run completes.
