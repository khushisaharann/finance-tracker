# Personal Finance Tracker

A full-stack app to record income and expenses, filter and search transactions, and view analytics.

- **Frontend:** React 18, React Router, Recharts, react-window (virtual scrolling)
- **Backend:** Node.js, Express.js, JWT authentication, role-based access control
- **Database:** PostgreSQL
- **Cache:** Redis
- **API docs:** Swagger / OpenAPI at `/api-docs`

## Repository layout

```
finance-tracker/
├── backend/        Express API (src/routes, src/middleware, src/docs, src/seed.js)
├── frontend/       React app (src/pages, src/components, src/context)
└── README.md
```

## Features

- Register and log in; JWT authentication; protected routes
- Roles: `admin` (everything, including user management), `user` (manage own transactions), `read-only` (view own transactions and analytics only)
- Add, edit, delete, search and filter transactions; categories such as Food, Transport and Entertainment
- Dashboard with yearly totals, category pie chart, monthly line chart and income vs expense bar chart
- Lazy-loaded routes, paginated transaction list, virtualized list rows
- Redis caching (analytics 15 min, categories 1 hour, invalidated on writes)
- Rate limiting: auth 5 requests / 15 min, transactions 100 / hour, analytics 50 / hour
- Injection and XSS protection: parameterized SQL, HTML tags stripped from input, Helmet security headers

## Role permissions

| Action | admin | user | read-only |
|---|:-:|:-:|:-:|
| View transactions and details | ✔ (all users) | ✔ (own) | ✔ (own) |
| Create / edit / delete transactions | ✔ | ✔ (own) | ✘ |
| View analytics | ✔ (all users) | ✔ (own) | ✔ (own) |
| List users, change roles | ✔ | ✘ | ✘ |

## Prerequisites

- Node.js 18 or newer
- PostgreSQL 13 or newer
- Redis 6 or newer

## Local setup

### 1. Create the database

```bash
createdb finance_tracker        # or create it in pgAdmin / psql
```

### 2. Start Redis

```bash
redis-server                    # or: docker run -p 6379:6379 redis
```

### 3. Backend

```bash
cd backend
cp .env.example .env            # then edit the values (see below)
npm install
npm run seed                    # creates the demo accounts and sample data
npm run dev                     # API on http://localhost:5000
```

Environment variables (`backend/.env`):

| Variable | Description |
|---|---|
| `PORT` | API port (default 5000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Redis connection string (if missing, caching is disabled) |
| `JWT_SECRET` | Long random string used to sign tokens (required) |
| `CORS_ORIGIN` | Comma-separated frontend origins allowed to call the API |

The tables are created automatically when the server starts.

### 4. Frontend

```bash
cd frontend
cp .env.example .env            # set VITE_API_URL if the API is not on localhost:5000
npm install
npm run dev                     # app on http://localhost:5173
```

## API documentation

With the backend running, open **http://localhost:5000/api-docs** for the Swagger UI. The raw OpenAPI JSON is at `/api/docs.json`.

Authenticated requests send the token as `Authorization: Bearer <token>`.

## Demo credentials

| Role | Email | Password |
|---|---|---|
| admin | admin@demo.com | Admin@123 |
| user | user@demo.com | User@123 |
| read-only | readonly@demo.com | ReadOnly@123 |

Running `npm run seed` again resets these accounts to the values above.

**Note:** login is rate limited to 5 attempts per 15 minutes per IP address. If you are locked out, wait 15 minutes or restart the backend.

## Caching performance

Measured locally on the seeded data (single request, `curl`):

| Endpoint | First request (database) | Repeat request (Redis) |
|---|---|---|
| `GET /api/analytics?year=2026` | 7.2 ms | 1.9 – 2.2 ms |
| `GET /api/categories` | 2.1 ms | 1.4 ms |

Analytics responses include `"cached": true | false`, and the dashboard shows whether a response came from Redis. Creating, editing or deleting a transaction clears the affected analytics entries.

## Security

- **SQL injection:** every query uses parameters (`$1`, `$2`, …); user input is never concatenated into SQL.
- **XSS:** input is stripped of HTML tags on the server, React escapes output on the client, and Helmet sets security headers.
- **Authentication:** bcrypt password hashes; JWTs expire after 1 day.
- **Authorization:** role checks use the role claim in the JWT; a role change takes effect after the user logs in again.

## Scripts

| Location | Command | Purpose |
|---|---|---|
| backend | `npm start` | Run the API |
| backend | `npm run dev` | Run the API with auto-restart |
| backend | `npm run seed` | Create demo accounts and sample data |
| frontend | `npm run dev` | Start the dev server |
| frontend | `npm run build` | Build for production (output in `dist/`) |
