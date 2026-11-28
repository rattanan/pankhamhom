# ปั้นคำหอม Intelligence

POC for **pankhamhom.rattanan.dev**, built in [rattanan/pankhamhom](https://github.com/rattanan/pankhamhom). A Thai sales and waste workspace using the supplied Excel data, with a printable proposal for connecting Microsoft ERP, POS and store spreadsheets.

## Run locally

Requires Node.js 20.9+ and Python 3. The POC at `/` does not require a database or ERP/POS credentials.

```bash
npm ci
npm run db:generate
npm run data:pankhamhom
node scripts/provision-pankhamhom.mjs
npm run dev -- --hostname 127.0.0.1
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Import reads `data/Sale_Waste_2025.08.xlsx` and generates the private, ignored `.data/pankhamhom.json`. The provisioning command creates one branch-scoped read-only test account and writes credentials to the private `.data/test-access.txt`. Never rerun it over an existing account file. Restart the server after reimporting. Missing data displays setup instructions, never fabricated metrics. Source data and read models must remain private.

## Demo

- Daily sales/waste, category distribution and date/branch/category filters.
- Server search, allowlisted sorting, numbered pages and branch/product drilldown.
- Interactive reduction scenario with downloadable assumptions.
- Source reconciliation and quality issues; actual ERP/POS connection status.
- Printable proposal with investment options, pilot, KPIs and rollout sequence.

The workbook has **58 store codes and 687 product codes**. SALE/WASTE cover **1–7 August 2025**; DO/FORECAST cover **1–8 August 2025**. Sales are **฿8,019,899**, waste value **฿470,716**, waste/sales **5.87%**. Both monetary totals reconcile to workbook footer controls. Waste value is not confirmed cost or recoverable profit. Approximately 400 stores is the supplied business context, separate from file coverage.

## Documentation

- [Proposal concept](docs/pankhamhom/proposal.md)
- [Scope and acceptance](docs/pankhamhom/implementation.md)
- [Architecture and rollout](docs/pankhamhom/architecture.md)
- [Historical template README](docs/pankhamhom/legacy-readme.md)

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

Tests cover synthetic calculation/validation/navigation cases and optional reconciliation against the local read model. Legacy database suites remain opt-in and require an isolated test database. No migration or seed is required for this POC.

## Hosting boundary

Requested target: **pankhamhom.rattanan.dev**. The owner authorized Git push and deployment to `ssh ntop:/opt/apps/pankhamhom`, with Nginx, PM2, Certbot and a test account on 2026-11-28. See the deployment runbook for verified status. The root requires a signed session and an active configured account with `analytics.read`, an exact dataset fingerprint and an explicit branch allowlist. Passwords use bcrypt cost 12. Sessions expire after eight hours and are revoked by disabling the account or changing its version. Login throttling and private append-only authentication events are included.

Deploy instructions: [Pankhamhom runbook](docs/pankhamhom/deployment.md). PM2 `pankhamhom` binds only `127.0.0.1:3017`. Nginx publishes only Pankhamhom entry points and assets; legacy APIs/routes are not published. Customer workbook/read model and account/audit files remain private and outside Git. Do not reuse historical CPE deployment commands.

Production integration, persisted tasks, AI ordering, ERP/POS write-back and measured savings are not implemented. Existing NTOP/CPE routes and data are retained; root branding and default workspace now use Pankhamhom.

## Verified deployment checkpoint

Source `b5ef860` is pushed and running under PM2 on `ssh ntop` at `/opt/apps/pankhamhom`, port 3017. Data and the read-only test account are private. Lint/typecheck/build passed; **848 tests passed, 34 opt-in skipped**. Server login/logout and totals were verified via SSH tunnel. **Public Nginx/HTTPS activation is pending interactive sudo**; the exact command is in the [deployment runbook](docs/pankhamhom/deployment.md). No database migration was performed.
