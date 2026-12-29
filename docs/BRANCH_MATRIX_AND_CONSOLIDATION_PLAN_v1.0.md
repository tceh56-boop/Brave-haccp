# MON CHEF CLOUD — Branch Matrix & Consolidation Plan v1.0

**Date:** 2026-12-29  
**Owner:** Слепцов Денис Владимирович  
**Companion document:** `docs/REPOSITORY_CONSOLIDATION_MAP_v1.0.md`  
**Status:** proposed plan only. No source consolidation approved.

## 1. Non-negotiable change policy

1. Preserve all original branches, tags, commits, files and repository history.
2. Do not delete, rewrite, force-push, rebase, squash, merge or retarget existing branches/PRs without explicit owner approval.
3. Do not change repository visibility, branch protection, rulesets, secrets, environments or collaborator permissions without explicit owner approval.
4. Work on the dedicated audit branch only. New audit documentation is allowed; application code remains untouched.
5. Every future code migration must be a reviewed PR with tests, rollback plan and source-to-target mapping.
6. Treat README and manifest claims as documentation claims until verified by tests/deployment evidence.

## 2. Full branch matrix — Brave-haccp

Base/default: `claude/new-session-jd6imq`. All 36 branch list entries in Brave-haccp returned `protected=false` at the time of the snapshot.

| Branch | Compare status | Ahead | Behind | Unique files in compare | Notes |
|---|---|---:|---:|---:|---|
| claude/amazing-cori-nctye5 | diverged | 28 | 238 | 185 | review before reuse |
| claude/audit-fixes-p0 | diverged | 1 | 143 | 273 | old broad snapshot |
| claude/awesome-clarke-gz52h1 | diverged | 15 | 238 | 154 | review before reuse |
| claude/ceh-ai-yandex | diverged | 4 | 103 | 15 | AI/Yandex work candidate |
| claude/core1-hardening-ci | ahead | 5 | 0 | 5 | draft PR #23; platform CI |
| claude/determined-turing-omppih | diverged | 4 | 240 | 3 | inspect unique commit |
| claude/dreamy-cerf-neie29 | diverged | 9 | 103 | 57 | review before reuse |
| claude/epic-newton-b1t9y3 | diverged | 2 | 186 | 7 | review before reuse |
| claude/finance-stage1 | behind | 0 | 179 | 0 | no unique commits in compare |
| claude/finance-stage2 | behind | 0 | 178 | 0 | no unique commits in compare |
| claude/finance-stage3 | behind | 0 | 177 | 0 | no unique commits in compare |
| claude/finance-stage4 | behind | 0 | 176 | 0 | no unique commits in compare |
| claude/finance-stage5 | behind | 0 | 175 | 0 | no unique commits in compare |
| claude/finance-stage6 | behind | 0 | 167 | 0 | no unique commits in compare |
| claude/hopeful-noether-p1tq48 | diverged | 8 | 238 | 300 | large divergent change set |
| claude/integrations-stage1 | behind | 0 | 155 | 0 | no unique commits in compare |
| claude/integrations-stage2b | behind | 0 | 151 | 0 | no unique commits in compare |
| claude/integrations-stage2 | behind | 0 | 152 | 0 | no unique commits in compare |
| claude/integrations-stage3 | behind | 0 | 150 | 0 | no unique commits in compare |
| claude/integrations-stage4 | behind | 0 | 149 | 0 | no unique commits in compare |
| claude/jolly-edison-vapdoq | diverged | 1 | 120 | 11 | review unique commit |
| claude/new-session-jd6imq | default | 0 | 0 | 0 | current default HEAD |
| claude/op-forms | diverged | 1 | 186 | 7 | compare with sibling op-forms branches |
| claude/op-forms-all | behind | 0 | 156 | 0 | no unique commits in compare |
| claude/op-forms-to-main | behind | 0 | 165 | 0 | no unique commits in compare |
| claude/optimistic-hypatia-ujsn6z | ahead | 1 | 0 | 18 | inspect unique commit |
| claude/pilot-mvp | ahead | 24 | 0 | 216 | large independent feature branch |
| claude/platform-stage0 | behind | 0 | 101 | 0 | historical base; already ancestor |
| claude/restaurant-service | ahead | 21 | 0 | 191 | separate Restaurant Service line |
| claude/ti-autobuild | behind | 0 | 161 | 0 | no unique commits in compare |
| claude/tsekh-standard-cloud | behind | 0 | 181 | 0 | historical cloud line |
| claude/ttk-processing | behind | 0 | 158 | 0 | no unique commits in compare |
| claude/ttk-processing-norms | behind | 0 | 143 | 0 | no unique commits in compare |
| claude/tu-autobuild | behind | 0 | 163 | 0 | no unique commits in compare |
| fixes/monchef-v101-audit-2026-12 | ahead | 104 | 0 | 223 | head of PR #24 |
| integration/github-external-audit | ahead | 2 | 0 | 1 | audit document branch |
| tsekh-core-1.0/integration | ahead | 2 | 0 | 2 | inspect two unique commits |

The compare endpoint reports status and commit/file differences against the current default branch. “Behind” does not mean safe to delete: a branch may be an intentional historical checkpoint or external integration base. “Ahead” does not mean ready to merge.

## 3. Separate private repository — branch details withheld

A second private repository is connected and has its own audit branch and private inventory document. Exact private repository name, branch names, commit SHAs and source paths are intentionally excluded from this public report. Its complete branch matrix and module audit are stored inside that private repository.

The private repository has three branches in the snapshot; all branch list entries returned `protected=false`. Its detailed compare results and integration recommendations are recorded only in the private audit document. Do not copy private source paths or branch metadata into public reports.

## 4. Pull request register — Brave-haccp

| PR | State | Draft | Commits | Files | API additions/deletions | Branch |
|---|---|---|---:|---:|---:|---|
| #23 | open | yes | 5 | 5 | +179 / -8 | claude/core1-hardening-ci |
| #24 | open | no | 104 | 223 | +40,989 / -1,472 | fixes/monchef-v101-audit-2026-12 |

PR #23 adds `.github/workflows/tsekh-core-platform.yml`, .gitignore and platform test/README adjustments. It is the candidate platform CI change, but remains unmerged and draft. Its workflow must be reviewed and verified by an actual successful run before relying on it.

PR #24 contains a large Restaurant Service/MON CHEF set. Compare endpoint summary and PR metadata reported different aggregate change totals in the observed responses; resolve that accounting difference using the full PR diff and commit list before review sign-off. Do not merge based on file count alone.

## 5. Confirmed technical review findings

### SEC-001 — audit redaction is incomplete (P1)

File: `platform/src/server/audit/audit.ts`.

The current `redact()` only iterates the immediate object's keys. Nested objects/arrays are returned without recursive inspection. Also, `audit.denied()` passes its event to `params()` without calling `redact()`, unlike `audit.record()`. Therefore the source code does not currently guarantee its comment “secrets never enter audit” for nested before/after fields or denied-event payloads. Add a recursive redaction design and regression tests in a separately approved code PR; do not hot-edit this file during consolidation.

### SEC-002 — tenancy controls require full policy coverage review (P1)

Files: `platform/src/server/db/pool.ts`, `platform/src/server/access/guard.ts`, migration 001 and subsequent migrations.

The code shows system and tenant transaction paths, `ceh_app` role, session-local app_user_id/app_org_id and server-side role/site/module checks. This is a good layered design direction, but every tenant table, write path, SECURITY DEFINER function, background worker, integration and bypass path must be tested. Migration 001 uses a SECURITY DEFINER membership predicate; review ownership, search_path, grants and function execute privileges across the full migration history.

### SEC-003 — public repository exposure (P0)

Brave-haccp is public. A limited search for several common secret markers is not a full secret scan. Review all current files and Git history, binary archives, demo credentials, manifests and deployment examples. If secrets are found, rotate/revoke them; removing a secret from a later commit does not remove it from Git history. Changing visibility to private is a separate owner decision and does not replace credential rotation.

### CI-001 — platform CI not in default branch (P1)

Default branch contains `.github/workflows/tsekh-cloud.yml`, scoped to `tsekh-standard/**`. The platform workflow exists on the PR #23 branch only. Until merged and successfully run, do not claim platform PR protection or automated verification is active.

### DOC-001 — private documentation hygiene (P2)

The private audit found an almost empty project README and a file with a documentation-style name that contains executable Node.js test source. Exact paths are retained only in the private audit. Preserve the files until references are checked; propose a documentation correction separately.

### BRANCH-001 — branch protection absent in branch list (P0)

All branch entries returned by the branch listing for Brave-haccp reported `protected=false`. A detailed private-repository branch-protection GET was blocked by the GitHub App (403); private branch details are retained in the private audit document. Before multi-agent development, establish rulesets/branch protection and verify required status checks in GitHub UI/API with an admin-capable connection.

## 6. Proposed canonical repository model

**Recommendation for approval:** keep `Brave-haccp/platform` as the candidate SaaS core, not yet as an irrevocably approved single source of truth.

Suggested responsibility model:
- `platform/`: future canonical runtime and database model after architecture and security gate.
- `tsekh-standard/`: preserved legacy implementation and reference for customer workflows, UI, import/export, installer and documentation.
- `gas/`: preserved Apps Script source and historical algorithms; use as a reference only after domain mapping.
- `monchef/`: preserved MON CHEF product/restaurant functionality and documents.
- Private restaurant-service repository: preserved waiter/KDS/finance development history; source of domain requirements, not direct production SaaS runtime. Exact repository and branch identifiers remain in the private audit.
- `docs/`: retained project decisions, standards and source maps.
- PR #23 and PR #24: separate review workstreams; neither is implicitly approved by this plan.

Do not create a monorepo by copying all legacy files into platform. The target should receive only a tested, mapped implementation of each approved domain.

## 7. Consolidation roadmap

### Gate 0 — inventory and baseline (current stage)
- [x] Confirm repository metadata and current default branch heads.
- [x] Inventory recursive Git trees for both repositories.
- [x] Enumerate all visible branches.
- [x] Compare every branch against its repository default branch.
- [x] Identify open PRs and their head/base branches.
- [x] Read representative package manifests, workflows, migrations and security code.
- [x] Create a dedicated audit branch and repository map.
- [ ] Obtain full workflow-run/status evidence.
- [ ] Complete history secret scan and license/binary review.
- [ ] Complete per-module dependency/import graph.

### Gate 1 — protection and safety baseline
Propose, but do not apply without approval:
- protect default branch and approved integration branch with PR-only changes;
- require at least one independent review;
- require CI checks (typecheck, unit/integration, build, migration/RLS checks);
- block force pushes and branch deletion;
- require conversation resolution and stale approval dismissal;
- configure CODEOWNERS for platform/security/migrations;
- restrict production environment deploy to owner-approved maintainers;
- keep secrets in GitHub Environments/Secrets, never in tracked files;
- review public visibility of Brave-haccp and its artifacts.

### Gate 2 — source-of-truth decision
- Approve platform as target SaaS core or choose another target.
- Select an integration branch policy.
- Mark all other branches as active feature, historical, superseded or review-required; no deletion in this gate.
- Establish semantic versioning and release tags.
- Record exact source HEADs and hashes in the master source map.

### Gate 3 — architecture and module map
For each domain record:
- source repo/branch/file/function and source commit;
- target API route/service/module;
- SQL tables, constraints, indexes, RLS policy and tenant ownership;
- roles/permissions and site scope;
- events, idempotency keys and side effects;
- external integration dependencies;
- tests, fixtures, error codes and acceptance criteria;
- migration and rollback procedure;
- status: legacy / mapped / porting / implemented / tested / accepted.

### Gate 4 — PR and branch triage
- PR #23: review platform CI, run it in isolated CI, inspect all changes, then ask owner for merge approval.
- PR #24: split review by domain (auth, restaurant service, waiter, KDS, finance, UI, deployment, tests); verify its 104 commits and 223-file diff; do not approve as one undifferentiated change.
- Private repository integration branch: review the unique commits recorded in its private audit document, run the waiter regression tests, then prepare a PR only after owner approval.
- Historical branches: classify, retain and document. Do not delete.

### Gate 5 — safe domain migration
For each approved module:
1. define contract and source behaviour;
2. write PostgreSQL schema/migration with constraints and RLS;
3. implement target service/API in a new PR;
4. port tests and add tenant-isolation/idempotency tests;
5. run migration from clean database and from prior supported version;
6. verify rollback/backup restore;
7. review UI and staff workflow;
8. obtain owner acceptance before release.

### Gate 6 — multi-agent development control
After protection is active, assign separate roles:
- Architect: owns contracts, source map, schema, ADRs; cannot merge own changes.
- Developer: implements one approved issue/branch at a time; cannot bypass CI.
- QA/Security: independent review, test evidence, RLS/tenant isolation, secret scan and acceptance report.
- Owner: approves architecture changes, merges, releases and production deployments.

All agents must work from the same approved issue, branch, commit and acceptance criteria. One shared repository does not make separate ChatGPT accounts a coordinated shared agent automatically; GitHub PR/CI and explicit ownership are the coordination mechanism.

## 8. Required decisions before applying repository settings

1. Confirm whether Brave-haccp should remain public or become private. No change has been made.
2. Confirm `platform/` as the intended SaaS core candidate, subject to security and QA gates.
3. Confirm whether PR #23 should enter formal review for eventual merge. No merge performed.
4. Confirm whether PR #24 should be decomposed into smaller review PRs. No branch or PR changed.
5. Confirm whether the private repository's integration branch should be prepared for PR review. No PR created.
6. Approve a branch protection policy before changing GitHub rules.

## 9. Current execution status

- Existing application source code: unchanged.
- Existing branches: unchanged.
- Existing PRs: unchanged.
- Existing repository settings: unchanged.
- New branch created: `audit/repository-consolidation-v1.0`.
- New audit map committed on that branch: `f6c7bc62cb057d32158626364bb8aafa620f0089`.
- Runtime tests/builds: not executed.
- Production deployment: not verified.

**Собственность Слепцова Дениса Владимировича. Разработчик кода — Слепцов Денис Владимирович.**
