# Support Ticket API

A support desk API built with Node.js, TypeScript, Express, PostgreSQL (Prisma) and Redis. Customers open tickets and follow the conversation, agents work through the queue, and admins assign tickets and check statistics. A small web interface is served from the same app.

## How it works

A ticket is one request for help. A customer opens a ticket to describe a problem, a support agent replies on it, and the whole conversation stays in one place until the problem is solved.

Every ticket has a status: Open (waiting for the team), In progress (being worked on), Resolved (an answer or fix was given) and Closed (finished, no more replies).

## Getting started

You need Node.js 22 or newer and Docker.

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:generate
npm run db:migrate
npm run dev
```

Before starting, open `.env` and set `POSTGRES_PASSWORD` (use the same password inside `DATABASE_URL`) and `JWT_SECRET`, which should be a random string of at least 32 characters.

The app runs on http://localhost:3000 and the API docs are at http://localhost:3000/docs.

Redis is optional. With `CACHE_ENABLED=false` the API runs without it.

## Roles

There are three roles: customer, agent and admin. Customers can open tickets and see and reply to their own. Agents can see every ticket, reply, and change a ticket's status and priority. Admins can do the same, and can also assign tickets to agents and see statistics.

Anyone who registers becomes a customer. To create an agent or an admin:

```bash
npm run staff:create -- agent@example.com Password123 AGENT
npm run staff:create -- admin@example.com Password123 ADMIN
```

If the email already exists, only its role changes and the password is left alone.

## Endpoints

```
POST   /auth/register
POST   /auth/login
GET    /auth/me

POST   /tickets                 open a ticket (customers)
GET    /tickets                 list tickets, filter with ?status=&priority=&page=&limit=
GET    /tickets/:id             a ticket with its replies
PATCH  /tickets/:id             change status or priority (staff), assign (admins)
POST   /tickets/:id/replies     reply to a ticket

GET    /admin/stats             ticket counts (admins)
GET    /admin/staff             agents and admins (admins)
GET    /health
```

Customers only ever see their own tickets. Asking for someone else's ticket returns 404.

## Scripts

- `npm run dev` starts the server with auto-reload
- `npm test` runs the tests
- `npm run typecheck` checks the types
- `npm run build` and `npm start` build and run the compiled app
- `npm run db:deploy` applies migrations in production

## Deployment

The included Dockerfile builds the app:

```bash
docker build -t support-ticket-api .
```

Run it with `DATABASE_URL` and `JWT_SECRET` set, plus `REDIS_URL` if caching is on, and run `npm run db:deploy` against the production database before the first start.

## Notes

Passwords are hashed with bcrypt and tokens are signed JWTs that expire after a day. Security headers come from Helmet, and there are rate limits on the whole API, on login and registration, and per user on creating tickets and replies. All input is validated with Zod. A user's role is read from the database on every request, so a role change applies immediately.

Ticket details and statistics are cached in Redis and cleared when a ticket changes. Permission checks still run on cached reads. If Redis is unavailable the app falls back to the database.
