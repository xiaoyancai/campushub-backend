# CampusHub prompt trajectory and system audit

**Audit date:** December 7, 2026 (Pacific time). **Audience:** Course reviewers and the next CampusHub maintainer.

## Evidence and release scope

The audit uses versioned context files, Git commits, checked-in lab notes, test results, Docker runs, and the production deployment. The repository preserves some steering prompts verbatim in the Lab 4 log. Full chat transcripts, prompt timings, and token counts are unavailable. Where an initial prompt is missing, the analysis describes what the recorded implementation achieved and labels conclusions as inferences. Commit references below are repository evidence, including the initial baseline `80178f7`, the reservation contract `69d1568`, persistence `6cdf61b`, frontend `55d2cc5`, browser acceptance `b4a4d79`, security review `a1527d4`, and cloud verification `e85fb02`.

## Context rules evolution

| Stage | What the context told the agent | How verification changed |
| --- | --- | --- |
| Initial baseline, `80178f7` | The first tracked equivalent of the Lab 1 rules was `AGENTS.md`. It prescribed Express, Mongoose and strict TypeScript, route → controller → service → model separation, typed contracts, safe errors, secret handling, and reporting actual checks. The commit has neither `.cursorrules` nor `CLAUDE.md`. | Review the layer boundaries and run checks before making claims. The original JSDoc and prompt transcripts are unavailable as independent evidence. |
| Full-stack context, `55d2cc5` | Added `CLAUDE.md` and frontend rules for typed React props, Axios isolation, OpenAPI compatibility, loading and error states, stale request cancellation, and explicit 409 feedback. | Verify asynchrony and the booking experience at the UI boundary. The case for these rules is visible in the client behavior, without a transcript proving when each rule affected agent output. |
| Context refactor, `08cc88a` | Made `AGENTS.md` the durable rule source. Reduced `CLAUDE.md` to a pointer, source-discovery scope, and locations for error handling and contracts. Added `.cursorignore` to omit large or generated inputs during routine discovery. | A fresh agent answered a constrained architecture query from five files. The documented `CLAUDE.md` reduction was 1,094 to 640 UTF-8 bytes, about 41%. This measures file size only. [Refactoring audit](refactoring-audit.md) |
| Final handoff | Updated the frontend rule to reflect the owner-scoped bearer JWT checks introduced in `a1527d4`. Kept repository-level isolation, public DTOs, and credential handling visible in the durable rules. | The operator-issued token model is distinguished from campus SSO and institution-level tenancy. Root tests now exercise the backend, frontend, and browser suites from a single entry point. [Final rules](../AGENTS.md) · [Context entry point](../CLAUDE.md) |

## Steering efficiency

### Lab 4 reservation engine

The initial implementation delivered operational availability filters and full student history. It kept the existing transaction boundary and half-open time ranges. The exact initial prompt is unavailable, so effectiveness is inferred from the working behavior and the two failing assertions captured in the lab notes.

The agent assumed unavailable rooms would produce zero matches without checking the seed data. The test failed with `1 !== 0` because `res-104` was already an unavailable room. The agent also preserved an active-only history assertion after the requirement changed to full history. The maintainer steered the first correction by directing the agent to inspect fixtures and test a real empty combination. For the second, the maintainer named the history contract and required updating OpenAPI and the regression assertion while preserving idempotent cancellation and slot release. Those instructions identified authoritative inputs and behaviors to preserve without prescribing syntax.

A separate review later found recognized Express client errors misclassified as 500. The documented remediation prompt specified the expected status codes, response hygiene, and regression checks. The lab record treats this as a reproduced review finding. It records no recurring loop for that incident. [Lab 4 steering log](lab4-steering-log.md) · [Lab 4 verification](lab4-verification.md)

### Lab 9 cross-browser acceptance

The first recorded browser implementation in `b4a4d79` added two observable scenarios: a successful booking and a clear rejection of a conflicting booking. It used real browser, API and database paths. The missing initial prompt precludes an assessment of prompt length or exact wording. The first commit demonstrates that the feature goal was captured, while follow-up commits show that CI runtime assumptions needed attention.

The workflow was pinned to an Ubuntu 24.04 runner (`053057c`), switched to a matching Playwright image with preinstalled browsers (`0d4487e`), and set the container user's home for Firefox (`1fffa5c`). These changes concern the environment where the tests run. Git does not prove that an agent invented a browser limitation. The corrective steering principle inferred from the diffs is to specify the failing environment and preserve the acceptance scenarios while making the runner reproducible. The final audit applied the same principle by retaining separate CI jobs and making root `npm test` run all suites. [Browser scenarios](../e2e/scenarios/reservation.feature) · [CI workflow](../.github/workflows/ci.yml)

## Full-SDLC system audit

### Architecture and data integrity

- Reviewed the route, controller and service source imports and reservation call path. All three route modules map endpoints to controllers and middleware. Controllers validate input and translate service outcomes to HTTP responses without importing Mongoose models. Services enforce booking and ownership rules without depending on Express. Mongoose models own persistence schemas. `src/app.ts` remains the composition boundary for middleware and database lifecycle.
- The React API module imports shared request and response types from `src/contracts/reservation.contract.ts`. The booking and history hooks call this typed API module. Public DTOs and database records stay separate. TypeScript helps detect declaration mismatches, while integration tests exercise the actual HTTP and persistence behavior.
- Reservation writes check overlap and increment the resource's booking version in a MongoDB transaction. Tests exercise competing reservations, adjacent windows, cancellation, and ownership checks. A replica set or transaction-capable Atlas cluster is required.
- The API documents two reservation PATCH operations. The final audit added PATCH to the configured-origin CORS preflight allowlist so browser consumers can reach those existing operations.

### Tests and coverage

Root `npm test` now runs the Jest coverage gate, the legacy Node regression suite, the CI tooling tests, the frontend Vitest suite, and all configured Playwright browser projects. CI runs the same suites across separate jobs. The Jest job still collects the failure output used by the existing remediation workflow. Coverage gates require at least 81% statements and branches overall for measured code and within both the controller and service groups.

| Check | Result |
| --- | --- |
| Jest services and HTTP integration | 57 passed |
| Legacy Node regression tests | 9 passed |
| CI remediation tooling tests | 6 passed |
| React Vitest unit and full-stack integration | 10 passed |
| Playwright acceptance | 6 passed across Chromium, Firefox, and WebKit |
| Measured backend coverage | 97.24% statements, 91.46% branches, 100% functions, 98.05% lines |
| Coverage by layer | Controllers: 95.52% statements and 88.13% branches. Services: 100% statements and branches. |

Coverage applies to the files configured in [jest.config.ts](../jest.config.ts). It does not measure the React bundle, infrastructure, or the entire repository. Browser acceptance and a production smoke test supply separate evidence.

### Security, containers, and live infrastructure

- Both Docker images built and the isolated Compose stack started. MongoDB initialized as a single-node replica set, the API health endpoint responded, and Nginx returned the seeded resources. The container browser check exercised both successful bookings and conflicts. [Deployment evidence](deployment.md)
- The API reads the MongoDB URI and signing key from runtime environment variables. The build context excludes environment files. Git history lists only sanitized environment templates under the checked environment filenames, and Git ignores root and client `.env`. This checks those paths and the configuration flow. It does not constitute an exhaustive secret scan of every historical blob.
- Root and client npm audits reported zero known vulnerabilities at audit time. The earlier high-severity frontend development dependency was corrected by updating transitive `ws` to `8.23.1` in `32e9407`. [CI evidence](https://github.com/xiaoyancai/campushub-backend/actions/runs/48002862075)
- The [Render frontend](https://campushub-web-z5lq.onrender.com/) and [API health endpoint](https://campushub-api-03az.onrender.com/api/v1/health) responded. A request from the deployed origin returned the expected CORS header. Earlier live browser verification created a booking, confirmed a conflict, and canceled the test booking. [Production smoke record](deployment.md#public-verification)
- Atlas uses a dedicated application user scoped to the `campushub` database and an IP allowlist containing the Render service's outbound ranges. The demo relies on issuer-provided tokens and has no self-service identity enrollment. Production health reports process availability and does not continuously probe MongoDB. The database-backed resource request supplies a separate connectivity check.

## Agentic SDLC reflection

I began CampusHub thinking that my main contribution would be translating requirements into TypeScript. By the end, my hardest decisions concerned boundaries, evidence, and the meaning of done. The reservation workflow made that shift concrete. I needed to decide which times count as overlapping, which statuses hold a slot, and what a student should see after cancellation. A generated implementation could compile while answering those questions incorrectly.

I learned to turn intent into checks that another person can repeat. When an availability assertion assumed the wrong fixture, the valuable instruction was to read the seed data and preserve the filter contract. When cancellation history changed, I had to align the API description, assertions, and visible behavior. These corrections were more durable than suggesting a snippet because they told the agent which evidence governed the decision.

The context files became a way to preserve decisions across sessions. Stable architecture and security constraints belong in the repository rules. The shorter tool entry point directs the agent toward the files that matter. I cannot infer token savings from file size alone, but I can check whether a fresh agent locates the contract, error handler, and relevant hooks from a bounded set of files.

Finally, deploying the application changed how I define verification. Local coverage says something about exercised branches in selected files. A green browser pipeline tests the workflow in another environment. A live reservation shows that hosting, browser origin policy, authentication, and database configuration work together. Those observations support different claims, and the handoff must keep them distinct. My role now is to make decisions legible, give the agent testable constraints, and preserve enough evidence for a reviewer to challenge the result. The strongest handoff lets the next maintainer repeat the checks, identify the source of a discrepancy, and make a change.

## Five-minute walkthrough

| Time | Screen and action | What to say |
| --- | --- | --- |
| 0:00–2:00 | Open the live app with a disposable student token already entered. Book Study Room 302, open **My bookings**, then attempt the same time range again. Show the conflict and cancel the test booking. | Explain how the confirmation, owner-scoped active list, and overlap alert demonstrate the live frontend, API, and Atlas working together. |
| 2:00–4:00 | Open `CLAUDE.md`, `AGENTS.md`, and the first two Lab 4 steering incidents in the IDE. Use the Git diff from `80178f7` for the original rules. | Explain why the fixture and contract became the authority for corrections. Point out where durable rules live and how the shorter context entry point guides discovery. |
| 4:00–5:00 | Show the passing GitHub Actions run and a terminal running `npm test`. Keep the completed output from an earlier run visible if the full suite outlasts the recording. | Identify the coverage scope and distinguish CI acceptance from the public reservation smoke test. |

Warm the deployed API before recording. Use a disposable, short-lived authorization token from the operator and display only the app, IDE, CI, and terminal. Keep credentials, clipboard, dashboards with secrets, and unrelated windows outside the captured area. Record a single take and verify the video link in a signed-out browser before adding it to the README and tagging the final release.
