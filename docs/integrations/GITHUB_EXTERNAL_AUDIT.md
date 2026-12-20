# GitHub External Repository Audit — ЦЕХ CORE

Date: 2026-12-21
Target repository: tceh56-boop/Brave-haccp
Working branch: integration/github-external-audit

## Safety policy

- Do not merge or deploy third-party code directly into CORE.
- Fork approved upstream repositories into the ЦЕХ GitHub owner space only after explicit fork action is available and the target names are reserved.
- Keep upstream license, copyright, NOTICE and attribution files.
- Pin every imported dependency to a commit SHA; record upstream URL, SHA, license, import date and local patches.
- Run dependency, secret, static-analysis, container and test scans in an isolated CI environment.
- Never import production secrets, customer data or live database dumps.
- Integrate via adapters / bounded contexts; no direct writes to the CORE database without reviewed migrations.
- Require human review and a passing test suite before any PR can be merged to protected branches.

## Candidate audit

| Candidate | Observed license | Useful scope | Preliminary decision | Main caveat |
|---|---|---|---|---|
| https://github.com/SuruchBoss/PaynEat-ERP | Apache-2.0 | Lot ledger, FEFO, procurement, receiving, production BOM/yield, approvals, audit trail | PRIORITY-1 for domain-model study and isolated pilot fork | README describes a walking skeleton / pre-v1.0; verify implementation and tests. Do not treat as production-ready. |
| https://github.com/clawnify/OpenKitchen | MIT | Recipe costing, nested preps, supplier price history, invoices, inventory/production, allergens, HACCP document expiry | PRIORITY-2 for selected patterns; fork only after dependency/architecture review | React + Hono + Cloudflare D1/Workers and Clawnify-specific packages; limited portability to a self-hosted Russian deployment. README says statutory accounting/VAT/e-invoicing are out of scope. |
| https://github.com/Wizarck/nexandro | AGPL-3.0 | Intended BOH, ingredient costing, supplier management, HACCP, lot tracking, labels, OCR service architecture | WATCHLIST; not yet a production dependency | README marks key modules as planned/in progress. AGPL-3.0 creates network-use source-offer obligations for modified versions; legal review required. |
| https://github.com/ury-erp/ury | AGPL-3.0 | Restaurant POS/KDS, menu/BOM, analytics and ERPNext integration | WATCHLIST / reference architecture | Built on Frappe/ERPNext; README warns active development and backward compatibility is not guaranteed. AGPL-3.0 and large platform footprint. |
| https://github.com/PaddlePaddle/PaddleOCR | Apache-2.0 | OCR/document extraction for invoices and scans | PRIORITY-1 as an isolated OCR service candidate | Model weights, language packs and transitive dependencies need separate license/security review; benchmark Russian invoices. |
| https://github.com/tesseract-ocr/tesseract | Apache-2.0 | Baseline OCR engine | PRIORITY-2 as lightweight OCR fallback | Needs language traineddata and post-processing; benchmark Russian tables/low-quality scans. |
| https://github.com/frappe/erpnext | GPL-3.0 | Accounting, inventory, purchasing, manufacturing and ERP patterns | REFERENCE ONLY pending legal/architecture decision | GPL-3.0 copyleft and framework coupling; not a drop-in module for proprietary CORE. |
| https://github.com/inventree/InvenTree | MIT | Inventory/stock location concepts, API and barcode workflows | REFERENCE ONLY; possible component pilot | General inventory/parts system, not food/HACCP-native; would need food lot/expiry/FEFO extensions. |
| https://github.com/harismuneer/Restaurant-Management-System | License not verified in this pass | Restaurant ordering, kitchen, hall and inventory examples | DO NOT IMPORT until license and code audit | Academic project; older Android/Firebase architecture and no verified production suitability. |
| https://github.com/dacostaaboagye/Restaurant-recipe-management | License not verified in this pass | Recipe UI patterns | DO NOT IMPORT until license and code audit | README indicates a small React/Redux/json-server application; insufficient evidence of production readiness. |

## Mapping to ЦЕХ CORE

- Traceability / lots / FEFO / recall: study PaynEat-ERP first.
- Procurement / receiving / stock ledger / production yield: study PaynEat-ERP first.
- Recipe costing / nested semi-finished products / supplier price history: study OpenKitchen; implement through CORE domain contracts.
- HACCP logs, Russian compliance, labels and expiry calculations: remain native CORE domain logic; Nexandro is only a roadmap reference until modules are implemented and verified.
- OCR / invoices / scans: evaluate PaddleOCR against Tesseract using a Russian document benchmark and human confirmation workflow.
- Accounting and warehouse platform: use ERPNext/URY as reference only until copyleft and integration costs are assessed.
- Barcode / stock location ideas: evaluate InvenTree patterns, not direct adoption.

## Fork execution status

The linked GitHub integration currently exposes repository search, read, branch and file operations, but no fork/create-fork action. The account has read access to public candidates; it does not have push permission to upstream repositories. Therefore no third-party fork has been created and no upstream code has been copied. This audit branch is a planning artifact only.

## Next gates before creating forks

1. Confirm the GitHub App/token exposes fork repository permission or create forks manually in the GitHub UI.
2. Reserve names under the ЦЕХ owner: tsekh-core-paynEat-audit, tsekh-core-openkitchen-audit, tsekh-core-paddleocr-audit, tsekh-core-tesseract-audit.
3. Fork upstream default branches without modifying them.
4. Enable branch protection, secret scanning, Dependabot/security updates and CI on each fork.
5. Pin audited upstream SHAs and generate SBOMs.
6. Build isolated adapters and contract tests; no direct merge into production CORE.
7. Legal review of AGPL/GPL candidates before any network deployment or distribution.

## Audit limitations

This is a repository-level preliminary audit based on accessible README, license, package/compose and security-policy files where available. It is not a full source-code, dependency, vulnerability, runtime, performance or legal audit. Missing SECURITY.md files are recorded as not found at the checked path, not proof that the project has no private disclosure process.


## R16 source audit (uploaded 2026-12-21)

Archive received: `Установка_MonChef_2026-12-14_LAB_ADMIT_R16.zip`.
The ZIP opens successfully (33,548,505 bytes). It contains 341 files: 149 Apps Script `.gs` files, 23 HTML files, 135 Markdown files, 12 CSV files, 11 PDF files, 5 JSON files and 5 images. The internal top-level directory is named `Установка_MonChef_2026-10-13`, not 2026-12-14; this is a packaging/provenance discrepancy to resolve against the release manifest. The archive is therefore treated as the uploaded R16 candidate, not independently authenticated as a December 14 release.

### Existing relevant implementation found

- `MonChef_V5_TraceabilityEngine.gs`: TRACE_LINKS graph, FACT-to-BATCH/TTK/CCP/EQUIPMENT links, forward/reverse traversal, rule events and object blocks.
- `MonChef_Traceability.gs`: batch summaries and raw-material/dish/production traceability read APIs.
- `MonChef_BatchLifecycle.gs`: batch split, move, opening, use, waste, return, correction, timeline and event-chain hash.
- `MonChef_V54_RESOURCE_STOCK_ENGINE.gs`: resource IDs, stock operations, reservations and adjustments.
- `MonChef_V74_Recall.gs`: recall scope, trace-based affected batch search, blocks, decisions, notifications and closure.
- `MonChef_V38_SHELF_LIFE_RULES.gs` / `MonChef_V40_PRODUCT_SHELF_LIFE.gs`: source-backed rule and product reference layers.
- `Code.gs`: shared Apps Script core, global ScriptLock wrapper, operation/audit helpers and `Склад_Партии` stock sheet.
- `DEPLOY_MANIFEST_FINAL.json`: declares `Склад_Партии` as the single stock source and requires pilot, backup/restore, acceptance and security checks before go-live.

### Static checks performed on the uploaded source

- All 149 `.gs` files passed Node.js v22.16.0 syntax parsing after copying to a temporary `.js` check file. This is a syntax-only check, not an Apps Script runtime test.
- 3,428 top-level function declarations were found across the `.gs` files; no duplicate top-level function names were detected.
- No executable unit/integration test suite was identified in the archive by filename/content inventory. Apps Script services and spreadsheet behavior were not runtime-tested.
- No database migrations or PostgreSQL schema are present in this Apps Script package; the operational store is Google Sheets.

### Traceability architecture gaps / risks to address before CORE integration

1. **Tenant isolation:** the inspected graph and stock row schemas do not carry a tenant/organization key. ScriptLock is global to the Apps Script project, not tenant-scoped. This package cannot be treated as a multi-tenant CORE persistence layer.
2. **Graph cycle prevention:** traversal uses a visited-node set to stop repeated queue expansion, but `_mcCreateTraceLink_` does not validate whether a proposed edge creates a cycle. Traversal safety is not graph integrity.
3. **Graph query cost:** `_mcTraceGraph_` loads the complete TRACE_LINKS sheet and scans all edges for every dequeued node. This is approximately O(V × E) for a query and is not suitable as a scalable genealogy query strategy.
4. **Stock ledger:** `Склад_Партии` stores a mutable remaining quantity; V54 also appends operation records, but this is not yet a strict append-only double-entry/ledger model with a rebuildable balance projection. Reconciliation between operation log and current batch balance must be tested.
5. **Idempotency:** `_beginOp_` creates an operation ID and writes an audit entry, but the inspected stock API signatures do not accept a client idempotency key. Retry safety is therefore not guaranteed solely by operation creation.
6. **Concurrency:** stock-critical paths use a project-wide ScriptLock, which serializes operations; this is a useful safeguard in the current Sheets environment but limits throughput and is not a substitute for database row locking/unique constraints in PostgreSQL.
7. **Immutable history:** BatchLifecycle writes a chained hash to its event sheet, but the inspected code does not establish tamper-proof storage or independently verified append-only permissions. A hash chain can detect some edits only if the chain is revalidated and its trusted head is protected.
8. **Split/merge:** split creates a child batch and a trace edge. A complete symmetric merge workflow with quantity conservation, source consumption, idempotency and atomic rollback was not established in the inspected core functions.
9. **Time:** installer manifest sets `Asia/Yekaterinburg`; event records often use JavaScript `Date` and spreadsheet-local formatting. A multi-region CORE service needs UTC instants plus explicit facility timezone and documented date-only semantics.
10. **Corrections:** BatchLifecycle has compensating correction events for some actions, but correction coverage and stock-ledger reversal semantics need a full operation-by-operation audit.

### Integration decision

Do not replace or rewrite the existing MonChef modules in place. Preserve the Apps Script package as a legacy operational source. Build the CORE Traceability Engine as a separate PostgreSQL-backed bounded context, then connect it using an adapter/outbox boundary. Import only reviewed domain behavior and contract-tested mappings; do not copy the mutable Sheets balance model as the CORE ledger.

Recommended implementation order:
1. Define tenant-scoped PostgreSQL schema and immutable inventory movement ledger.
2. Add idempotency keys and unique constraints at command boundaries.
3. Add transactionally consistent split/merge operations with quantity conservation.
4. Persist graph nodes/edges with tenant-scoped foreign keys and cycle policy.
5. Add indexed forward/reverse genealogy queries and recall snapshots.
6. Add outbox/event processing, replay protection and reconciliation jobs.
7. Add migration/contract tests using synthetic fixtures only; no live restaurant data.

### Current boundary

This audit updates documentation only. No source file inside the uploaded ZIP was modified. No upstream repository was forked or copied. The original CORE default branch remains untouched.
