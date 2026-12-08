# CampusHub deployment

| Deliverable | Status |
| --- | --- |
| Live application URL | [CampusHub](https://campushub-web-z5lq.onrender.com/) |
| Live API health check URL | [API health](https://campushub-api-03az.onrender.com/api/v1/health) |
| Public reservation end-to-end check | Passed on December 7, 2026 (Pacific time) |

## Local containers

From the repository root, create an ignored `.env` if one does not already exist. The default MongoDB URI points to the local Compose database. Use a unique secret for local reservations.

```sh
test -e .env || (umask 077; printf 'RESERVATION_JWT_SECRET=%s\n' "$(openssl rand -hex 32)" > .env)
docker build -t campushub-backend .
docker build -f client/Dockerfile -t campushub-frontend .
docker compose up --build
```

If you already have an `.env`, set `RESERVATION_JWT_SECRET` to a random value of at least 32 bytes and leave `MONGODB_URI` unset or set it to `mongodb://db:27017/campushub?replicaSet=rs0`. Compose initializes a single-node replica set for reservation transactions. It waits for the primary, seeds sample resources, and starts the API. The database volume persists across restarts. If port 5000 is in use, add `BACKEND_HOST_PORT=15000` to `.env` and use that port in the direct API URL. The frontend proxy still connects to container port 5000.

- Frontend: http://localhost:3000
- Direct API health: http://localhost:5000/api/v1/health
- API via the frontend proxy: http://localhost:3000/api/v1/resources

## Local verification

On December 7, 2026, both Docker images built successfully on an Apple Silicon Mac using Colima. Docker Compose brought up the MongoDB replica set, Express API, and Nginx frontend. The direct API health check returned `status: ok`, and the Nginx API proxy returned the four seeded resources. Chrome passed both reservation tests against the running Compose stack, including reservation creation and the overlapping-booking alert. The API host port was set to 15000 because port 5000 was in use.

## Render and MongoDB Atlas

1. Create an [Atlas Free cluster](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/). Create a database user with read/write access to the `campushub` database and add the API service's Render outbound addresses to the Atlas IP access list. Copy the driver URI with the database path set to `/campushub`.
2. Connect the private repository in Render and create a [Blueprint](https://render.com/docs/blueprint-spec) from `render.yaml`. The Blueprint defines a Docker API service and a static React site.
3. In the API service, set `MONGODB_URI` to the Atlas URI, `RESERVATION_JWT_SECRET` to a new random value of at least 32 bytes, and `CLIENT_ORIGIN` to the exact frontend origin with no trailing slash. The manifest sets `NODE_ENV=production`. The Dockerfile's default command seeds sample resources idempotently before starting Express. Leave the Render Docker Command override blank.
4. In the static site, set `VITE_API_BASE_URL` to the API origin followed by `/api/v1`. Use the actual service URLs assigned by Render for steps 3 and 4, and redeploy after updating either value. Vite reads its setting at build time.
5. Open the frontend, check that the resources load, and request the API health URL. Record the two verified URLs in the table.

## Public verification

The public API health check returned HTTP 200 with `status: ok`. The Render frontend loaded resources from the API with CORS enabled for its HTTPS origin. In the public browser interface, a test student booked Study Room 302 and saw the confirmation and an active booking. Attempting to book the same window displayed the overlap alert. The test reservation was canceled, and the student's active bookings list was empty afterward.

The API uses an Atlas Free (M0) cluster in Oregon. The application database user has `readWrite` access to `campushub`; the Atlas IP access list contains only the two outbound ranges shown for the Render API service.

## Reservation browser check

Run from the repository root with the frontend and API origins in the environment. Set `CAMPUSHUB_BROWSER_TEST_SECRET` privately to the API's reservation signing secret. The test signs short-lived tokens for disposable student IDs, drives the public booking form, checks the confirmation and overlap behavior, and cancels its test reservations.

```sh
npx playwright install chromium
CAMPUSHUB_E2E_FRONTEND_URL="$FRONTEND_ORIGIN" \
CAMPUSHUB_E2E_API_URL="$API_ORIGIN" \
npx playwright test --project=chromium
```

For Compose, use `http://localhost:3000` and `http://localhost:5000` as the two origins and the local signing secret. For Render, use the two HTTPS origins and the production secret.
