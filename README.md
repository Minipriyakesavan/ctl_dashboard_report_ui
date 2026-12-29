# ctl-dashboard-report-ui

Frontend for the CTL Resource Intelligence Dashboard. React 18 SPA built with Vite, authenticated via CTL SSO cookie.

## Stack

- **Framework:** React 18 + React Router v6
- **Build tool:** Vite
- **Charts:** Chart.js + react-chartjs-2
- **HTTP:** Axios (with JWT bearer token interceptor)
- **Export:** jspdf + html2canvas (PDF), xlsx / xlsx-js-style (Excel)
- **Tests:** Vitest + Testing Library

## Prerequisites

- Node.js 18+
- Backend API running (see `ctl-dashboard-report-api`)

## Setup

```bash
cp .env.example .env
# fill in values (see Environment Variables below)
npm install
npm run dev
```

App runs at `http://localhost:5173`.

## Environment Variables

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend API base URL (e.g. `http://localhost:4000`) |
| `VITE_APP_BASE_URL` | App base path for sub-directory deployments (default `/`) |

## Pages

| Route | Page | Access |
|---|---|---|
| `/` | Overview | Authenticated |
| `/performers` | Top/bottom performers | Authenticated |
| `/departments` | Department breakdown | Authenticated |
| `/resources` | Resource list & detail | Authenticated |
| `/chat` | AI chat assistant | Authenticated |
| `/upload` | Excel upload & history | `can_upload` or admin |
| `/admin` | User & department management | Admin only |

## Scripts

```bash
npm run dev            # development server
npm run build          # production build → dist/
npm run preview        # preview production build
npm test               # Vitest test suite
npm run test:coverage  # coverage report
```

## Auth Flow

1. App calls `GET /api/auth/ctl-check` on load — validates the CTL SSO cookie.
2. On success, user info + permissions (`can_upload`, `can_delete`, `can_see_all`) are stored in `AuthContext`.
3. JWT is stored in `localStorage` and attached to every API request via Axios interceptor.
4. Routes requiring elevated permissions redirect to `/` if the user lacks them.
