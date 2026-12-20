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
