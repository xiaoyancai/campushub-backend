# CampusHub frontend lab

React + TypeScript + Vite + Axios + CSS Modules. The existing backend and OpenAPI are retained. For local setup and production links, see the [onboarding guide](README.md).

The homepage opens in guest demo mode. To use the student credential workflow in this guide, add `?operator` to the frontend URL.

## Quick local review (no external MongoDB required)

Requires Node 22.12+ and npm. From this repository:

```bash
npm ci
npm ci --prefix client
export RESERVATION_JWT_SECRET=$(openssl rand -hex 32)
STUDENT_ID=student-001 node --import tsx --input-type=module -e '
  import { reservationSigningKey } from "./src/middleware/auth.ts";
  import { signTestToken } from "./src/test/reservation-token.ts";
  console.log(await signTestToken(
    process.env.STUDENT_ID, reservationSigningKey(process.env.RESERVATION_JWT_SECRET), "30m",
  ));
'
npm run dev:lab
```

In a second terminal:

```bash
npm run dev --prefix client
```

Open http://127.0.0.1:5173. Enter `student-001` and paste the printed token into **Reservation access token**, then select **Apply**. The command issues a disposable token for the local database. For the README curl examples, use `STUDENT_ID=user-456` and the same signing key as the running API. `dev:lab` starts the actual Express API with a temporary MongoDB replica set and four seeded resources. The first run downloads a MongoDB binary. Data resets on shutdown. For persistent data, use the existing backend setup with `MONGODB_URI`, seed via `npm run seed`, and use `npm run dev` instead. Do not run both APIs simultaneously.

## Implemented

- Resource cards, ROOM/EQUIPMENT/LAB API filters, empty/error/retry/loading states and unavailable-resource controls.
- Booking form validates timestamps and end > start, converts local times to ISO UTC, and submits exactly the four writable contract fields.
- Explicit DOUBLE_BOOKING and RESOURCE_UNAVAILABLE 409 alerts; retry after failures; 15-second request timeout.
- My bookings loads the selected student's active reservations, resolves resource names, cancels via DELETE (204), and refreshes from the API.
- The student selector takes a matching reservation access token. The client keeps the credential in memory for the current page and sends it on reservation requests.
- Stale read requests are aborted. Pending mutations disable controls. Frontend guidelines are appended to AGENTS.md.

The default Axios base URL is `/api/v1`. Vite proxies `/api` to `http://127.0.0.1:3000`, so local development needs no CORS change. For deployment, serve API and client under one origin or configure a real API URL and backend CORS. Optional configuration is documented in `client/.env.example`; Vite variables are public and must never contain secrets.

## Verification

```bash
npm run typecheck
npm run lint
npm run test:backend
npm run build --prefix client
npm test --prefix client
```

The full-stack Vitest test mounts the actual React components in jsdom and uses the real Express API and MongoDB. It verifies a duplicate booking alert, restored submit state, cancellation, list refresh, and released-slot rebooking. Unit tests additionally cover invalid ranges, contract payload fields, network failure recovery, supplementary resource-name failure, cancellation failure, and stale responses after filter/student changes. Backend tests cover concurrency and other API edge cases.

Manual audit: book Study Room 302; book the same resource/time again; expect the explicit conflict alert; close the form, open My bookings, cancel; book the same slot again. Type filters and student switching should refresh without stale data. Times are shown in your device timezone. API operational availability is not a guarantee that a particular time slot is free.

Lint uses the TypeScript/React ESLint tools installed in `client/`; install both dependency sets before running root `npm run lint`. Root lint checks backend, frontend, tools and tests. `npm run lint --prefix client` checks the frontend separately.
