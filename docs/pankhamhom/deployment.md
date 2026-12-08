# Pankhamhom deployment runbook

Owner-authorized target (2026-11-28):

- Repository: `https://github.com/rattanan/pankhamhom.git`, `main`.
- Host: `ssh ntop` (rattanan account); checkout `/opt/apps/pankhamhom`.
- Domain: `https://pankhamhom.rattanan.dev`.
- PM2: `pankhamhom`, one fork, loopback `127.0.0.1:3017`.
- Private files: `/opt/apps/pankhamhom-private` (0700), credentials/audit 0600.
- No database, production migration, ERP/POS credentials or existing service restart needed.

## Release

1. Run lint, typecheck, tests and build. Commit only source and push `main`. Never include `.env*`, the customer workbook, `.data/`, credentials, screenshots, logs or previous task output.
2. Confirm clean server checkout and preserve previous revision/configuration. Pull with `git pull --ff-only origin main` in `/opt/apps/pankhamhom`.
3. Install locked dependencies and run `npm run db:generate` (client generation only). Transfer the supplied workbook privately, import offline, and keep a private source copy. No raw data goes to Git/static assets.
4. On first provisioning only: set `PKH_PRIVATE_DIR=/opt/apps/pankhamhom-private`, `PKH_ENV_FILE=/opt/apps/pankhamhom/.env.production.local`, then run `node scripts/provision-pankhamhom.mjs`. This refuses to overwrite existing credentials, creates an account scoped to the supplied fingerprint and 58 explicit branches, and writes private `test-access.txt`. The account cannot change business records.
5. Run quality gates/build on the target. Start or restart only `pankhamhom` with `deploy/ecosystem.config.cjs`; save PM2 state. Confirm all other PM2 process IDs/start times unchanged.
6. As root, run `bash /opt/apps/pankhamhom/deploy/configure-nginx.sh`. This installs the domain-specific vhost, validates before reload, requests TLS via Certbot, redirects HTTP to HTTPS and checks renewal timer. It retains existing TLS configuration on rerun. Nginx publishes root/sign-in/assets only and rate-limits sign-in.
7. Verify public HTTPS and certificate, unauthenticated redirect, wrong-password denial, real test login, correct totals, filters/search/sort/pages/detail, scenario, logout, cookie security, retained-route 404 and authentication audit. Record deployed Git SHA and status below.

## Account operations

Protected account file is the POC identity source, independent from NTOP/CPE identity. Disable `active` to revoke access at the next request; change `version` to revoke all sessions. Password changes require a new bcrypt cost-12 hash and version. Never log password/hash/token. Provisioning/change authorization belongs to the deployment operator; there is no public administration API.

The signed cookie expires after eight hours and is checked against current account configuration each request. The one-instance process login throttle limits repeated attempts per hashed username. Nginx adds IP rate limiting. Authentication events use UTC timestamps and principal IDs/fingerprints; no password/token/PII is recorded. Source checksums prevent accidental account access to replacement datasets. Refreshing source data therefore requires an explicit account-scope review.

## Rollback

Retain the pre-release Git revision and previous domain config in private backups. Stop only `pankhamhom`, restore the approved application revision, rebuild, then restart only this process. Keep account/version/audit/data files private and intact. Restore only this domain's Nginx backup if required, validate with `nginx -t`, then reload. Do not roll back other sites or restore/delete unrelated databases. This release introduces no database migration.

## Status

Application revision `b5ef860` is pushed to origin/main and pulled into `/opt/apps/pankhamhom`. Locked dependencies and Prisma client generated, with no migrations. After owner approval of the specific data transfer, the workbook was uploaded to private storage, its 66,919-fact model imported, and one read-only scoped account provisioned. Credentials are in private `test-access.txt`, never Git.

Local lint/typecheck/tests/build passed. Lint retains seven pre-existing prospect warnings and zero errors. Local and final server tests: **848 passed, 34 opt-in skipped**. Server build passed. PM2 `pankhamhom` is online, bound to loopback port 3017, and PM2 state is saved. All 17 pre-existing process IDs and start times were unchanged.

Server HTTP: `/sign-in` 200, anonymous `/` 307. Browser QA through an encrypted SSH tunnel verified the actual server test-account login, exact headline totals, what-if download acknowledgement and logout. Local browser QA additionally verified wrong-password denial, combined branch/category filters, sorting, pagination, branch-to-product drilldown, item details, empty/reset state, proposal, and 390px responsive width without document overflow. Download completion was not confirmed by the browser automation event API; the actual button action and acknowledgement were verified. Screenshots and credentials remain outside Git.

**Pending operator action:** the rattanan account requires interactive sudo authentication. The app is ready, but Nginx vhost activation, Certbot issuance and public HTTPS verification are not complete. Run:

```bash
ssh -t ntop 'sudo bash /opt/apps/pankhamhom/deploy/configure-nginx.sh'
```

The isolated Nginx check parsed the configuration successfully; its bind check required elevated permission for port 80, so full `nginx -t` remains part of the privileged script. After operator completion, verify the public URL, TLS, HTTP redirect, root login redirect, actual test-account login and legacy-route 404 before marking deployment complete. No claim of public TLS readiness is made at this checkpoint.

## AI Assistant release — 2026-11-28

Application revision `fd74674df66fe82a8c01b797845cd506db1f73e1` is live on `ntop:/opt/apps/pankhamhom`. The release was built in private staging before activation. Server lint, typecheck, tests and build passed. Lint had seven existing warnings. Tests passed 851 with 35 skipped, including the optional data reconciliation skipped in staging. The local suite with the data fixture passed 852 with 34 skipped.

Only PM2 `pankhamhom` was restarted and PM2 state was saved. PID and start time for the other 17 processes were verified. The previous build and revision marker are retained under `/opt/apps/pankhamhom-private/backups/ai-release-fd74674.OArUA3`. The existing AI provider configuration in `.env.production.local` was used. This release required no migration, seed or Nginx change.

Public HTTP redirects to HTTPS. On HTTPS, sign-in returned 200, anonymous root redirected to sign-in and the retained assistant API route returned 404. Chromium verified real sign-in, the Secure/HttpOnly session cookie, opening the mobile balloon, an answer from the configured provider for the Proposal guidance prompt, keyboard focus return and logout.

## Waste pilot simulator and branch drilldown — 2026-12-07

Application revision `bcdf291f1ccb55efc90224225dd9ce00169acda1` is live on `ntop:/opt/apps/pankhamhom`. The release passed lint (seven existing warnings), typecheck, tests (855 passed, 34 skipped), and production build in private staging with the existing read model. Activation restarted only PM2 `pankhamhom`, saved PM2 state, and verified that the other 17 processes retained their PIDs and start times. The previous build and revision are retained at `/opt/apps/pankhamhom-private/backups/waste-release-bcdf291.qJc5io`. This release required no database migration, data import or Nginx change.

Public HTTP redirected to HTTPS, anonymous root redirected to sign-in, sign-in returned 200, and the legacy assistant API returned 404. Chromium at 390px verified test-account login, Secure/HttpOnly session cookie, pilot scope controls and file download, branch → category → SKU navigation with the date filter preserved, and logout.

## Weekly demand and shelf-life planner — 2026-12-08

Application revision `f308220a07a25219a522143661385762e6e2ce98` is live on `ntop:/opt/apps/pankhamhom`. Private staging passed lint (seven existing warnings), typecheck, tests (863 passed, 34 skipped), and production build. After SSH connectivity returned, activation restarted only PM2 `pankhamhom`, saved PM2 state, and verified that the other 17 processes retained their PIDs and start times. The previous revision and build are retained at `/opt/apps/pankhamhom-private/backups/weekly-release-f308220.9RV8W5`. This release required no database migration, data import or Nginx change.

Public HTTPS Chromium checks at 390px covered sign-in, the Secure/HttpOnly session cookie, the seven-day plan and all three scenario controls, a simulated stockout, the dated download and its content, branch/category navigation, and logout. Public HTTP redirected to HTTPS, anonymous root redirected to sign-in, sign-in returned 200, and the legacy assistant API returned 404.
