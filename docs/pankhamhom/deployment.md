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

Deployment is in progress. Final source revision, validation, public URL/TLS result and any required operator action will be recorded after execution. Preflight confirmed existing server checkout is clean at initial commit, Node 22, PM2, Nginx and Certbot are installed. The rattanan SSH account requires interactive sudo authentication for Nginx/Certbot.
