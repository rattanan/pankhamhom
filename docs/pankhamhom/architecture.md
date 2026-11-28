# Pankhamhom architecture and rollout

## Local POC

`scripts/import-pankhamhom.py` reads four source tabs with streaming XLSX/XML. It never executes formulas/macros/external connections. Pivot and Compare outputs are excluded. Footer-only rows are independent monetary controls, not transactions. Python Decimal converts money to integer satang with half-up rounding. Signed adjustments are retained. Repeated day/store/item keys are aggregated, not assumed to be erroneous duplicates without transaction IDs.

The ignored `.data/pankhamhom.json` is a private read model at calendar date/store/item grain. Missing source values remain null. Quantities are not pooled across products with different units. Workbook/read model stay outside `public/` and Git. Root requires a Pankhamhom signed session and an active file-configured read-only account. Each account has an explicit dataset fingerprint, branch allowlist and capability. Source facts/products are scoped before filtering; global source metadata is removed for partial scopes. Passwords are bcrypt cost 12. JWT issuer/audience, signature, expiry and account version are checked on every request. HttpOnly/SameSite cookies use Secure and the __Host- prefix in production. Login attempts are throttled and authentication events append to a private audit file. Keep the application listener on loopback behind HTTPS Nginx. Client components receive selected scenario totals, not the workbook. No remote ERP/POS/AI requests occur.

Server components filter/aggregate/sort/paginate the finite sample, loaded once per process. Reimport and restart to refresh. Search is capped at 100 characters; sort is allowlisted; dates are validated/clamped; table page size is eight. Whole-file scanning is a POC method, not the production design for all stores/history. No new REST contract or database schema is added.

Domain sums use satang; the scenario uses BigInt for exact half-up rounding. Ratios/chart geometry use numbers. Dates are calendar dates with explicit Asia/Bangkok presentation. Eight days are not used to train a forecast model.

## Proposed production flow

```mermaid
flowchart LR
  ERP[Microsoft ERP adapter] --> STAGE[Private staging]
  POS[POS adapter] --> STAGE
  XLS[Validated spreadsheet] --> STAGE
  STAGE --> WORKER[Queue workers: validation and reconciliation]
  WORKER --> DB[(Governed data model)]
  DB --> UI[Scoped dashboard and review]
  UI --> HUMAN[Responsible person confirms]
  HUMAN --> TASK[Approved pilot task and audit]
  TASK --> MEASURE[Waste, stockouts and sales evaluation]
```

Confirm ERP version and POS provider before choosing adapters. Define field ownership, branch/SKU/unit mappings, transaction IDs, date boundaries, freshness and source controls. Keep invalid records and source extracts private. Distinguish zero, no record and late data.

Use immutable ingest batches/checksums, idempotent upserts, retry/dead-letter handling, source lineage and reconciliation. Long imports/exports run in queue workers. Production queries need indexes/bounds and Decimal-compatible monetary columns. Add forward migrations only with approved schema.

Reuse identity after defining Pankhamhom capabilities/branch scopes; do not relabel construction tables or NTOP sales roles. Enforce all read/write/export scope on server. Persist decisions/audit/outbox transactionally when applicable. Introduce maker/checker and stale-update controls before write-back. ERP/POS write-back needs its own contract and human confirmation.

## Deployment boundary

Target name: `pankhamhom.rattanan.dev`. Origin is `https://github.com/rattanan/pankhamhom.git`. The owner subsequently authorized push/deployment, Nginx/PM2/Certbot and test-account provisioning. See deployment.md for actual execution results. No database migration is needed.

The approved POC deployment uses private source/account files and Nginx publishes only root, sign-in and assets. Before a broader production rollout, replace operator-managed POC accounts with approved identity lifecycle/SSO, govern retention/backup, and run full security/UAT. File audit is application append-only, not a separately immutable audit service. Login throttle is process-local for the single PM2 instance, plus Nginx rate limiting. This is a limited POC, not a full enterprise identity implementation. Never copy the private model into public assets. Historical CPE/Docker deployment files do not provision the private POC dataset.

No migration or database is needed for the local POC. Legacy DB functions retain their existing environment requirements.
