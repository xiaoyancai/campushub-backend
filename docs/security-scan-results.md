# CampusHub security scan results

Scanned November 30, 2026 with Node.js 24.21.0, npm 11.19.0 and ESLint's `eslint-plugin-security`. npm counts affected packages, including packages whose severity comes from a transitive dependency.

## Dependency scans

| Lockfile and scan | Moderate | High | Critical | Total |
| --- | ---: | ---: | ---: | ---: |
| Backend before | 20 | 3 | 1 | 24 |
| Frontend before | 10 | 0 | 3 | 13 |
| Backend after | 0 | 0 | 0 | 0 |
| Backend runtime after, with `--omit=dev` | 0 | 0 | 0 | 0 |
| Frontend after | 0 | 0 | 0 | 0 |

Every baseline Critical or High package flag is listed below. Advisory links are included for direct flags. Packages can also be flagged because of a dependency.

| Lockfile | Package | Severity | Advisory or dependency |
| --- | --- | --- | --- |
| Backend | `cross-spawn` | Critical | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) |
| Backend | `body-parser` | High | [GHSA-27r3-jxmh-p828](https://github.com/advisories/GHSA-27r3-jxmh-p828) |
| Backend | `follow-redirects` | High | [GHSA-mrwp-f3q8-3g9p](https://github.com/advisories/GHSA-mrwp-f3q8-3g9p) |
| Backend | `mongoose` | High | [GHSA-gg4r-jv3p-qx3c](https://github.com/advisories/GHSA-gg4r-jv3p-qx3c), [GHSA-wr5m-5jph-8m96](https://github.com/advisories/GHSA-wr5m-5jph-8m96), [GHSA-8332-j7wj-wjw4](https://github.com/advisories/GHSA-8332-j7wj-wjw4), [GHSA-6972-9mcm-vhwj](https://github.com/advisories/GHSA-6972-9mcm-vhwj) |
| Frontend | `cross-spawn` | Critical | [GHSA-ghv9-86vm-4v8m](https://github.com/advisories/GHSA-ghv9-86vm-4v8m) |
| Frontend | `tinypool` | Critical | [GHSA-5gmw-xhrv-c9v3](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [GHSA-85c8-ppgw-ccpr](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) |
| Frontend | `vitest` | Critical | Through affected `tinypool` and `@vitest/mocker` versions |

Updated both lockfiles and upgraded Vitest to 5.1.2. The backend keeps Jest 30.5.2 and uses npm overrides for `glob` 14.0.6 and `test-exclude` 7's `minimatch` 11.0.10. These overrides address the remaining Moderate advisories in the test tooling. All final scans reported zero affected packages across all severity levels. [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4), [GHSA-qxr8-q827-836c](https://github.com/advisories/GHSA-qxr8-q827-836c), [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249)

## Static analysis

The first plugin run reported two warning-level rules. One was a bounded timestamp regex in the reservation controller. The controller now caps input at the longest supported timestamp and uses fixed-length fractional alternatives. The second was a dynamic deletion in a test fixture using keys from a fixed test table. That fixture now builds a new payload from the remaining fields. The final scan completed with zero errors and zero warnings. ESLint reports rule levels, while the source audit in [security-audit.md](security-audit.md) gives each finding a risk priority.

## Reproduction and exit status

The following local commands all exited with status 0. CI runs the two full-lockfile audits with a High severity failure threshold and runs security lint.

```bash
npm audit --audit-level=low --json
npm audit --omit=dev --audit-level=low --json
npm audit --prefix client --audit-level=low --json
npm run security:lint
```

## Regression verification

| Check | Result |
| --- | --- |
| Jest and Supertest | 57 passed |
| Jest coverage | Thresholds passed, with 97.24% statements and 91.46% branches in the configured controller and service scope |
| Legacy API and model tests | 9 passed |
| Frontend Vitest, including real Express and MongoDB integration | 10 passed |
| Playwright on Chromium, Firefox and WebKit | 6 passed |
| Backend typecheck, backend and frontend builds, and repository lint | Passed |
