# CampusHub

CampusHub lets students find study rooms, equipment, and labs, reserve an available time, and manage active bookings. It rejects overlapping bookings for a resource and releases the time slot when a booking is canceled.

- [Live application](https://campushub-web-z5lq.onrender.com/)
- [Live API health check](https://campushub-api-03az.onrender.com/api/v1/health)
- [Deployment and live verification](docs/deployment.md)
- [Prompt trajectory and system audit](docs/prompt-trajectory-report.md)

## Architecture

```mermaid
flowchart LR
    UI["React + Vite<br/>Render Static Site or local Nginx"]
    API["Express routes<br/>authentication and routing"]
    HTTP["Controllers<br/>validate requests and shape responses"]
    Rules["Services<br/>booking and conflict rules"]
    Model["Mongoose models"]
    DB[("MongoDB replica set<br/>Atlas in production")]
    UI -->|"Axios /api/v1"| API
    API --> HTTP --> Rules --> Model --> DB
```

The React API client in `client/src/api/campushubApi.ts` uses the shared TypeScript contracts in `src/contracts/`. The [OpenAPI specification](docs/openapi.yaml) describes HTTP behavior. The server checks and inserts reservations in one transaction, incrementing the resource's booking version to serialize competing writes across API instances. Adjacent time slots are allowed. Pending and confirmed reservations block overlaps. Cancellation releases the slot and retains the history.

The health and resource endpoints are public. Reservation requests require a signed, short-lived bearer token and are scoped to its student subject. The home page starts an isolated guest session when you first book a resource or open My bookings. No sign-in or manual token is needed. Guest bookings are separate from student records and other visitors’ sessions. Keep the page open to manage your demo bookings. Open the app with `?operator` to use an operator-issued student token. See the [security audit](docs/security-audit.md) for the token contract and security scope.

## Local setup with Docker

From the repository root, create an ignored `.env` if it does not already exist:

```sh
test -e .env || (umask 077; printf 'RESERVATION_JWT_SECRET=%s\n' "$(openssl rand -hex 32)" > .env)
docker compose up --build
```

Use the same development secret as the running API to issue a local booking token using the [frontend guide](FRONTEND.md#quick-local-review-no-external-mongodb-required). Open the app with `?operator` to enter the token and student ID. An existing `.env` needs a valid `RESERVATION_JWT_SECRET`. Compose starts MongoDB, initializes a replica set, seeds four sample resources and starts the application.

| Endpoint | Local address |
| --- | --- |
| Frontend | [localhost:3000](http://localhost:3000/) |
| API health | [localhost:5000/api/v1/health](http://localhost:5000/api/v1/health) |
| API through Nginx | [localhost:3000/api/v1/resources](http://localhost:3000/api/v1/resources) |

If the host already uses port 5000, set `BACKEND_HOST_PORT=15000` in `.env`. Run `docker compose down` to stop the stack. Compose retains the named MongoDB volume between runs.

## Local setup with Node.js

Use Node.js 24, the version used in CI. Install both sets of dependencies:

```sh
npm ci
npm ci --prefix client
```

For an isolated demo, follow the [local token setup](FRONTEND.md#quick-local-review-no-external-mongodb-required), run `npm run dev:lab` from the same shell as the signing secret, and in a second terminal run `npm --prefix client run dev`. Open [127.0.0.1:5173](http://127.0.0.1:5173/). Vite proxies API calls to port 3000. The temporary database resets when the API stops.

For a persistent database, provide a MongoDB replica set or a transaction-capable Atlas cluster. Export `MONGODB_URI` and a development `RESERVATION_JWT_SECRET` in your shell, then run:

```sh
npm run seed
npm run dev
```

Run Vite in a second terminal as above. To run the compiled API, use `npm run build && npm start`. If you change the API's development port, update Vite's proxy target to match.

## Configuration

| Setting | Where it is used |
| --- | --- |
| `MONGODB_URI` | API runtime. Required for standard Node execution and Render. Compose provides a local default. |
| `RESERVATION_JWT_SECRET` | API runtime. Set a random secret of at least 32 bytes. Use separate values for development and production. |
| `PORT` | API listen port. Defaults to 3000 under Node and 5000 in the container. |
| `BACKEND_HOST_PORT` | Compose host-side API port, defaults to 5000. |
| `CLIENT_ORIGIN` | API runtime. Set to the browser frontend origin without a trailing slash for cross-origin requests. |
| `VITE_API_BASE_URL` | Public frontend build-time setting. Defaults to `/api/v1`; in Render use the live API origin with `/api/v1` appended. |
| `NODE_ENV` | Set to `production` for the deployed API. |

Put local Compose settings in an ignored `.env`. For standard Node execution, export settings in the shell. Save production secrets in Render's environment settings. Vite settings are bundled into browser assets and must contain public values only. Use [.env.example](.env.example) and [client/.env.example](client/.env.example) as templates.

## Verification

After installing both dependency sets, install the Playwright browsers and run the full suite:

```sh
npx playwright install chromium firefox webkit
npm test
```

On Linux hosts missing system libraries, use `npx playwright install --with-deps chromium firefox webkit`. The first run may download a temporary MongoDB binary. Keep local API port 3000 and frontend port 5173 free while running Playwright. The tests create isolated databases.

The root test command runs Jest with coverage, the Node regression and CI tooling suites, frontend Vitest unit and full-stack integration tests, and browser acceptance tests. Use `npm run test:coverage` to run only the coverage gate and `npm run test:e2e` for only the browser suite. Jest enforces at least 81% statements and branches overall for the measured services and controllers, and for each of those two groups. The coverage report is written to `coverage/`.

See [GitHub Actions](https://github.com/xiaoyancai/campushub-backend/actions) for repository checks and [docs/deployment.md](docs/deployment.md) for the separate production verification.

## Demonstration

Public screencast link pending recording and upload.
