# Pankhamhom POC — scope and acceptance

Active direction: owner request 2026-11-28 for a Pankhamhom demo and proposal using the supplied workbook and brand site. Target name: `pankhamhom.rattanan.dev`. The owner subsequently authorized Git push, deployment to ssh ntop:/opt/apps/pankhamhom, Nginx/PM2/Certbot and a test user. See deployment.md for execution status. Prior NTOP/CPE contracts, routes, data and historical migrations are retained.

## Changed files

| Files | Change |
|---|---|
| `app/page.tsx`, `app/layout.tsx`, `app/sign-in/*` | Default workspace, metadata/icon, scoped CSS |
| `components/pankhamhom/workspace.tsx` | Six views, filters, charts, tables, source quality, printable proposal |
| `components/pankhamhom/scenario.tsx` | Waste-reduction pilot simulator, scenario download, print button |
| `components/pankhamhom/workspace.css` | Brand, responsive layout, keyboard focus and print styles |
| `lib/pankhamhom/model.ts`, `data.ts` | Validated query, calculations, list behavior, private server-only read model |
| `scripts/import-pankhamhom.py` | Reproducible import and independent source controls |
| `public/pankhamhom/*` | Original logo/product imagery from https://www.pankhamhom.com/ |
| `tests/unit/pankhamhom.test.ts` | Synthetic validation and optional local reconciliation |
| `package.json`, `package-lock.json` | Name and data import command |
| `.gitignore` | Keep workbook private |
| `README.md`, `docs/pankhamhom/*`, baseline headers | Direction, setup, proposal and rollout boundary |

## Acceptance

| Criterion | Verification |
|---|---|
| Pankhamhom default workspace and brand | Root, six menus, metadata, original assets |
| Metrics derive from supplied data | Money reconciles to independent source footers |
| Population/period accurate | 58 stores, 687 products; actuals 1–7 Aug, plans 1–8 Aug 2025 |
| Server date/store/category filtering | Combined filters, validation, clamping and reversed ranges |
| Search/sort/numbered pages | Shared primitives, allowlist, deterministic ties, eight rows, empty/reset state |
| Branch/product drilldown and what-if | Authorized branch → product category → SKU and item detail, historical waste benchmark, exact satang rounding and scenario download |
| Actuals and assumptions distinguished | Unconnected ERP/POS, source limitations, historical and what-if labels |
| Proposal addresses business problem | Platform choices, pilot/control, rollout, KPIs and data checklist |
| Legacy retained | Legacy API/schema/auth/domain unchanged; isolated POC authentication added; no migration |
| Mobile/accessibility | Semantic tables, aria-sort/current, focus/skip link, responsive and print CSS |

## Data evidence

SHA-256: `fb3b7bcadfd463f5d98f9068d43c8a78c990fdcbbcb0dde1455edf452c4eed51`.

| Tab | Rows | Dates | Amount |
|---|---:|---|---:|
| SALE | 50,002 | 1–7 Aug 2025 | ฿8,019,899 |
| WASTE | 8,580 | 1–7 Aug 2025 | ฿470,716 |
| DO | 39,730 | 1–8 Aug 2025 | quantities retained at item grain |
| FORECAST | 41,831 | 1–8 Aug 2025 | quantities retained at item grain |

Additional rows on repeated day/store/item keys: SALE 3, WASTE 1,541, DO/FORECAST 0. These are not assumed erroneous duplicates. There are signed adjustments and 11 waste-unit spellings. TR07/TR06 lack a supplied dictionary. Waste/sales = 470,716 / 8,019,899 = 5.87%. No sale rows on 8 Aug is not proven zero revenue.

## Verification and limitations

Final quality gate and browser results are recorded below. Real-DB suites require an isolated test DB; no DB, ERP or POS connections are configured for this POC.

Analytics at `/` now require a signed session, active capability, dataset fingerprint and branch allowlist. Test accounts use private file configuration and bcrypt hashes. Authentication success/denial/logout/provisioning append private audit evidence. Legacy DB auth is unchanged and Pankhamhom cookies do not grant legacy API access. Nginx excludes retained template routes. Import is offline and requires server restart. In-memory aggregation covers this finite 66,919-fact sample; production needs indexed queries and worker ingestion. Scenarios download locally and do not persist business decisions. Operational approval/tasks, forecasting, actual savings attribution and write-back remain future work. No migration is required.

Additional files for authorized deployment: `lib/pankhamhom/access-policy.ts`, `session-policy.ts`, `auth.ts`, `components/pankhamhom/sign-in-form.tsx`, `scripts/provision-pankhamhom.mjs`, `tests/unit/pankhamhom-auth.test.ts`, `.env.example`, `deploy/*` and `docs/pankhamhom/deployment.md`.

## Verified checkpoint — 2026-11-28

Local and final server gates passed: lint (seven retained warnings, zero errors), typecheck, 848 tests passed / 34 opt-in skipped, and production build. Branch/category filtering, sorting, pagination, branch/product detail, empty/reset, proposal, wrong-password denial, real login/logout and 390px width were checked in-browser. Server test account and headline totals were verified through SSH tunnel. Account-scope/session negative cases have automated coverage. No real-DB or full legacy E2E suite was run: isolated database/integration providers are not configured and no legacy domain/schema changes were made. Public HTTPS checks await operator sudo for Nginx/Certbot; see deployment.md.

## Workspace AI Assistant

The authenticated workspace has a Pankhamhom-branded balloon based on the CPE assistant. It offers Thai starter prompts, free-text questions and follow-up turns in all six views. Changing the view or filters starts a new conversation. The transcript stays in browser memory.

The Server Action revalidates the Pankhamhom session and dataset scope on every call. The provider receives the question, bounded conversation history and a server-generated snapshot of the selected view. Analytics views use the current filters and, where applicable, the current table page. Connections and Proposal send workspace guidance. Account details, the source workbook and raw transaction rows are excluded. The private POC audit records the actor, timestamp, action, outcome, correlation ID, view, model and prompt version without storing chat content. Requests are read-only and limited to one in flight per account with a three-second cooldown in the POC process.

Set `OPENAI_API_URL`, `OPENAI_API_KEY` and `OPENAI_MODEL` in the existing server-only `.env.production.local` for an approved OpenAI-compatible provider. When these are missing or the provider is unavailable, the balloon displays an error and the workspace remains usable. The Server Action uses the existing root route. No migration or new public proxy route is required.

Verified on a local production build in Chromium with a local mock provider. The check covered login, all six views, focus and Escape, portrait and landscape layouts, filtered context, follow-up and provider outage. The production provider was outside this verification.


## Waste pilot simulator and branch drilldown

The planning view ranks up to 12 branch/category pairs by modeled avoidable waste within the selected dates and authorized scope. It uses days with positive net sales and a recorded nonnegative net waste amount for that pair. With at least three eligible days, it takes the middle observed daily waste-to-sales ratio (the upper middle with an even count) as the reference. At each eligible day’s actual sales, it rounds the reference waste to the nearest satang. It models the excess above that level for either the single worst day or every day above the reference. The display and download compare actual and modeled waste for the eligible days at unchanged sales. This is a retrospective pilot hypothesis based on WasteAmt. Actual spend avoided requires verified costs, and the pilot tracks sales and stockouts as well as waste.

Click a branch in Branch Performance to see category totals and click a category to see SKUs and product detail within that branch and date range. Each level uses server-side search, sorting and eight-row pagination. Breadcrumb links return to broader levels. The assistant uses the active table level and scoped detail. No migration or additional configuration is required.

## Weekly demand plan and shelf-life simulation

The planning page leads with a Monday–Sunday plan for one branch, category and SKU. Use the existing authorized date/branch/category filters to choose historical sales. The default pair prioritizes a complete weekly sales profile and then recorded waste value. SKU selection shows the weekday coverage. The plan uses the rounded mean of observed nonnegative integer sales quantities by weekday, including explicit zeros. It blocks simulation if any weekday lacks an eligible observation. The file contains only one complete weekday cycle. Picking a target week assigns calendar dates to the plan while using the same weekday profile. Historical sales are a demand proxy and can be lower than actual demand when items sold out. The prior historical monetary scenario remains available below the weekly planner.

The three inputs are remaining sellable days from receipt (including receipt day), delivery schedule, and buffer per delivery expressed as days of average sales. The comparison holds these inputs and demand constant. The reference ships the eligible cycle demand plus buffer. The planned policy accounts for stock expected to remain sellable during the cycle. Both start with zero stock, receive before opening, sell the earliest-expiring lot first, remove expired units after close and report the remaining sellable stock on Sunday. Days between shipments that shelf life cannot cover show unmet demand. Quantities are shown and exported per SKU in source sales units. Shelf life is a scenario input pending product/lot validation by the quality team. No new data source, storage, actual reorder, or configuration is required.

Sources informing the design include [Huber’s bakery demand forecasting and replenishment research](https://madoc.bib.uni-mannheim.de/52366/), [Huber and Stuckenschmidt’s study of bakery calendar effects](https://doi.org/10.1016/j.ijforecast.2020.02.005), and [US EPA guidance on preventing wasted food at the source](https://www.epa.gov/sustainable-management-food/prevent-wasted-food-through-source-reduction).
