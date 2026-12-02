# Multi-Vendor Marketplace Dashboard

React + Vite + Tailwind frontend, Node/Express API, PostgreSQL (Supabase), JWT + bcrypt auth, Recharts, Lucide.

## Setup
1. Create a Supabase project and copy its Postgres connection string.
2. API:
   ```bash
   cd server && cp .env.example .env   # fill DATABASE_URL, JWT_SECRET, ADMIN_*
   npm install
   npm run seed          # DROPS and recreates all tables, creates admin + dummy data
   npm run seed:empty    # same, but admin only (test the empty-database state)
   npm run dev           # http://localhost:5000
   ```
3. Client (new terminal):
   ```bash
   cd client && npm install && npm run dev   # http://localhost:5173 (proxies /api to :5000)
   ```
Seeded logins: admin = `ADMIN_EMAIL` / `ADMIN_PASSWORD` from `.env`; sellers = e.g. `aarav@techhaven.test` / `Seller@123`.
All data is dummy. No payments are processed.

## Security
- Public signup always creates a `seller` (status `pending`); the `role` field in the request body is ignored. The only admin is created by `npm run seed`.
- Passwords hashed with bcryptjs (10 rounds); JWT expires in 1 day. Admin endpoints return 403 for sellers, 401 without a token. A seller can read only their own `/api/sellers/:id*`.
- All SQL is parameterized.

## Database
`users` 1—1 `sellers` 1—N `products` N—M `orders` (via `order_items`). Full DDL with PKs, FKs, CHECKs and indexes: `server/schema.sql`.
Revenue = sum of `quantity * unit_price` for items in **completed** orders. Pending orders = orders with status `pending`.

## API (JSON, `Authorization: Bearer <token>`)
| Method | Path | Access | Notes |
|---|---|---|---|
| POST | /api/auth/signup | public | name, email, password, storeName |
| POST | /api/auth/login | public | email, password |
| GET | /api/dashboard | admin | revenue, orders, active sellers, pending orders, monthly revenue |
| GET | /api/categories | admin | distinct product categories |
| GET | /api/sellers | admin | query: search, status, category, from, to |
| GET | /api/sellers/:id | admin or owner | profile, contact, status, counts, revenue |
| GET | /api/sellers/:id/products | admin or owner | price and stock |
| GET | /api/sellers/:id/orders | admin or owner | order history for this seller's products |
| PATCH | /api/sellers/:id/status | admin | active, suspended, pending |

Errors: `{ "error": "message", "errors": { "field": "message" } }` with 400/401/403/404/409/500.

## Architecture
React SPA (routes, auth context, toast context) → fetch → Express (auth middleware → validation → SQL joins) → Postgres.

```mermaid
flowchart LR
  A[Signup form] --> B{Valid?}
  B -- no --> A
  B -- yes --> C[POST /auth/signup]
  C --> D{Email exists?}
  D -- yes --> A
  D -- no --> E[Create user as seller + pending store]
  E --> F[JWT returned] --> G[Seller store page]
```

```mermaid
flowchart LR
  A[Admin opens Sellers] --> B[Set tab, search, filters]
  B --> C[GET /api/sellers?...]
  C --> D[JWT + admin role check]
  D --> E[SQL joins and aggregates]
  E --> F{Rows?}
  F -- none --> G[Empty state]
  F -- some --> H[Table] --> I[Click row] --> J[Seller details]
```

## Automated tests
`cd server && npm test` seeds the database, runs 14 API tests (`test/api.test.js`), re-seeds with `--empty`, then runs the empty-database test (`test/empty.test.js`). It needs `DATABASE_URL` in `.env`, and it wipes that database, so use a throwaway one.

Covered: empty signup fields, weak passwords, role escalation attempt, duplicate email, wrong login, 401/403 access control, seller isolation, dashboard totals checked against independent SQL, tabs/search/category/date filters, SQL-injection string, zero-product seller, large revenue (bulk 500-unit orders), status updates, invalid ids and routes, empty database.

## Self-test report
Run against local PostgreSQL 16: 15/15 automated tests pass. API and Vite dev proxy smoke-tested with curl (login, dashboard). The client production build succeeds.

Not yet verified: UI behaviour in a real browser and mobile/tablet layouts at 375px, 768px and 1280px. Check these manually, and against your Supabase database (the app has only been run on local Postgres).
