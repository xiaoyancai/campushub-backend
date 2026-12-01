# CampusHub reservation security audit

## Threat model

The API receives untrusted headers, route parameters, queries and JSON. It verifies reservation tokens at the router before the controller reads the request. The token subject is the trusted owner identifier. The service scopes MongoDB filters to that owner when reading or updating a reservation. The database stores public reservation IDs, student IDs, scheduled times and states. An unauthenticated caller or another student must not gain access to those records or alter their booking states. Resources and health remain public.

## Prioritized findings

| Priority | Finding | Baseline evidence and impact | Remediation |
| --- | --- | --- | --- |
| High | A01 Broken Access Control and A07 Authentication Failures | All reservation routes accepted anonymous calls. `getById`, `confirm` and `cancel` queried by public ID alone. A user could read or change another student's reservation, and cancellation could release the reserved slot. | Require a signed, expiring JWT. Match the authenticated subject within every ownership-sensitive database filter, including the confirmation fallback lookup. Return the same 404 for missing and other-owner records. |
| High | A01 Broken Access Control and A07 Authentication Failures | Creation trusted the body `userId` and history trusted the path `userId`. Callers could book or view history under a different identity. | Require both values to match the verified subject. Persist and query with the verified subject. Return 403 for an identity mismatch. |
| Critical and High | A03 Software Supply Chain Failures | The baseline lockfiles contained Critical or High advisory matches for backend and frontend packages. | Update affected lockfiles and replace the affected Vitest release. The linked scan record lists baseline packages and final counts. |
| Defense in depth | A05 Injection and parameter pollution | The controller already required scalar IDs and a fixed create body shape. Route parameters were strings, and the service constructed its own filters. Direct NoSQL injection was not confirmed. Reservation routes silently ignored query parameters. Resource filters already rejected repeated values for the supported keys. | Reject query parameters on reservation routes and reject MongoDB operator, dotted and prototype-related keys throughout parsed reservation bodies. Use explicit equality operators on public IDs and owner values. Continue requiring scalar values and a create body allowlist. |
| Existing control | A01 Mass assignment | Creation rejected extra keys and explicitly constructed the service input. Updates assigned a server-selected status. No mass assignment was confirmed. | Preserve the create allowlist and server-managed `id` and `status`. Reject unsafe body keys before controller processing. |
| Existing control | A10 Mishandling of Exceptional Conditions | Express 5 forwards rejected controller promises to centralized middleware. Malformed requests receive fixed 4xx messages. Unexpected failures, including orphaned resource references, produce a generic 500. | Keep safe error handling and exercise malformed input and unexpected errors through regression tests. Cap timestamp input at the longest supported format before regex evaluation. |

## Authorization contract and scope

All reservation operations require a bearer token. The verifier accepts HS256 with a configured server secret, issuer `campushub`, audience `campushub-reservations`, a nonblank `sub` and an unexpired `exp`. Missing and invalid credentials return 401. The application uses one owner namespace and has no administrator bypass. Existing records remain associated with their stored `userId`, so any real deployment must use issuer-controlled, unique student subjects and verify how legacy records were assigned before importing them. The repository provides token verification and assumes a trusted issuer authenticates users before giving them tokens. [OWASP Top 10:2025](https://top10.owasp.org/2025/)

The React UI accepts a bearer token for the selected student and holds it in memory. The browser tests use an isolated signing key with the temporary local database. See [FRONTEND.md](../FRONTEND.md) for a disposable local review session and [openapi.yaml](openapi.yaml) for the API contract.
