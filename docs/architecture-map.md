---
status: current
mode: current
updated_at: "2026-07-03"
reflects_commit: "a16b800"
language: "TypeScript 6.0 on Node.js 22+"
build_cmd: "npm run build"
test_cmd: "npm run test:run"
lint_cmd: "npm run lint"
migration_tool: ""
frontend: ""
---

# Architecture map — telegram-news-filter-bot

> The **current** architecture (what exists today), produced by `survey` and read by
> specify / design / data-model / implement. Refresh with `survey` when the repo drifts past
> `reflects_commit`. The authored foundation in `docs/adr/` and `docs/context-architecture.md`
> is reconciled below, not replaced.

## Stack

- **Language / runtime:** strict TypeScript 6.0 compiled as NodeNext modules for Node.js 22+
  (`package.json:5-7`, `package.json:34`, `tsconfig.json:2-11`).
- **Runtime frameworks:** none installed yet. grammY, Drizzle/SQLite, and an optional MTProto client are
  accepted target choices, not current dependencies (`package.json:28-36`,
  `docs/adr/ADR-0001-application-stack.md:14-20`).
- **Build / test / lint:** `npm run build`, `npm run test:run`, and `npm run lint`; Vitest uses V8
  coverage and ESLint uses type-aware TypeScript rules (`package.json:9-16`,
  `vitest.config.ts:3-9`, `eslint.config.js:17-25`).
- **Delivery tooling:** OpenSpec contracts, deterministic QA/traceability scripts, Git hooks, and a
  GitHub Actions verification workflow (`scripts/qa-verify.mjs:13-68`,
  `.github/workflows/ci.yml:24-56`).

## C4 — system as it is

```mermaid
C4Container
    title Current containers - telegram-news-filter-bot
    Person(engineer, "Engineer or operator", "Defines contracts and runs local delivery checks")
    Container(app, "Application scaffold", "TypeScript 6 / Node.js 22+", "Exports the application name; no running bot or process entry point exists yet")
    Container(specs, "Product contract set", "Markdown / OpenSpec", "Holds approved requirements and six baseline capability specifications")
    Container(qa, "Deterministic quality gates", "Node.js ESM scripts", "Validates lint, tests, build, traceability, evidence, and OpenSpec contracts")
    Container(automation, "Automation dispatcher", "Node.js ESM + JSON registry", "Runs disabled-by-default maintenance checks and surfaces reports")
    Rel(engineer, app, "Builds and tests")
    Rel(engineer, specs, "Authors and approves")
    Rel(engineer, qa, "Invokes through npm and Git hooks")
    Rel(qa, specs, "Checks requirement and capability traceability")
    Rel(automation, qa, "Invokes selected deterministic checks")
```

The Telegram Bot API, MTProto, SQLite, and end users are deliberately absent from this current
container view because no application adapter or datastore exists in `src/` yet (`src/index.ts:1`).

## Module inventory

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| Application scaffold | `src/` | single source export + co-located unit test | `src/index.test.ts:1-8` | Establishes a compiling/tested package baseline; it does not boot a service. |
| Product contracts | `docs/requirements.md`, `openspec/specs/` | requirements + capability specifications | `scripts/check-traceability.mjs:31-40` | Defines approved behavior and the capability-level acceptance scenarios. |
| QA and release gates | `scripts/*.mjs`, `docs/qa/`, `trace/` | command scripts + generated reports/graphs | `scripts/qa-verify.mjs:13-68` | Runs and records deterministic delivery checks. |
| Scheduled automations | `automations/`, `scripts/automations/` | registry + dispatcher + jobs + output adapters | `scripts/automations/run.mjs:16-20` | Executes bounded maintenance jobs; the registry master switch currently disables the layer. |

No runtime domain modules or layers have been implemented. The authored context architecture reserves
`lib/{domain}/` for future domain code, but that path is guidance rather than current structure
(`docs/context-architecture.md:21-31`).

## Conventions (cited — the rules a new feature must match)

- **Module wiring / registration:** ESM modules use explicit relative imports with `.js` extensions;
  runtime registration is not established because there is no process entry point
  (`src/index.test.ts:1-4`, `package.json:5`).
- **Error handling:** application error conventions are not established. Operational scripts fail
  with thrown `Error` values or non-zero process exits and emit a concise diagnostic
  (`scripts/automations/lib/registry.mjs:8-23`, `scripts/automations/run.mjs:30-33`).
- **IDs:** no application entity-ID convention exists. Requirement IDs are stable and parsed into the
  trace graph by deterministic tooling (`docs/requirements.md:1-4`,
  `scripts/check-traceability.mjs:63-85`).
- **Persistence / DB access:** no driver, repository, schema, or access layer exists. SQLite is
  accepted, while the persistence library remains deferred (`docs/adr/ADR-0001-application-stack.md:16-20`).
- **Migrations:** no migration tool or naming convention exists; `migration_tool` remains explicitly
  unknown (`package.json:28-36`).
- **Tests:** Vitest tests are currently co-located with source and use `describe` / `it` / `expect`;
  planned integration and E2E commands tolerate empty suites (`src/index.test.ts:1-8`,
  `package.json:13-16`).
- **Inter-module communication:** the runtime has no module boundaries yet. Engineering tooling uses
  direct ESM imports and synchronous child processes (`scripts/automations/run.mjs:16-20`,
  `scripts/automations/run.mjs:113-129`).
- **Secrets:** real environment files and recognizable credentials are blocked by the pre-commit
  hook; application secret values are expected through environment variables
  (`scripts/hooks-pre-commit.mjs:17-41`, `.env.example:1-13`).
- **Traceability:** feature-code commits require requirement or slice trailers, and specifications,
  tests, plans, and recordings are joined by stable IDs (`scripts/hooks-commit-msg.mjs:13-34`,
  `scripts/check-traceability.mjs:89-159`).

## Datastores

| Store | Engine | Accessed via | Notes |
|---|---|---|---|
| None implemented | — | — | Drizzle with `better-sqlite3` is the accepted target, but there is no current dependency, schema, migration, or access code (`docs/adr/ADR-0001-application-stack.md`). |

## Frontend / UI foundation

<!-- N/A: no frontend. The approved MVP explicitly has no browser UI requirement (docs/requirements.md:84). -->

## Where things live / closest precedents

- A new runtime capability has **no implemented feature precedent yet**. Put its product behavior in
  the matching `openspec/specs/{capability}/spec.md`, then introduce domain code under the authored
  `lib/{domain}/` convention (`docs/context-architecture.md:25-30`).
- A new deterministic quality check belongs in `scripts/`, is exposed through `package.json`, and is
  composed into `scripts/qa-verify.mjs`; `check-traceability.mjs` is the closest complete precedent
  (`package.json:17-26`, `scripts/qa-verify.mjs:13-68`).
- A new maintenance automation belongs in `scripts/automations/`, is registered in
  `automations/registry.json`, and surfaces findings through the shared output adapter
  (`automations/registry.json:11-58`, `scripts/automations/run.mjs:83-110`).
- A new unit test should follow the co-located Vitest precedent until a domain-specific test layout is
  established (`src/index.test.ts:1-8`).

## Constraints & known tech-debt

- Matching must stay deterministic and rule-based; AI models and external AI APIs are prohibited in
  the product runtime (`docs/requirements.md:32-40`, `docs/adr/ADR-0001-application-stack.md:22-23`).
- The repository is at capability-delivery stage: the approved Telegram, SQLite, localization,
  matching, retry, and lifecycle architecture is not implemented in `src/` (`docs/current-state.md:3-7`,
  `src/index.ts:1`).
- There is no runtime start command, composition root, configuration loader, domain boundary,
  persistence adapter, or migration path yet (`package.json:9-26`, `src/index.ts:1`).
- Integration and E2E commands currently pass with no tests, so their existence is not evidence of
  implemented cross-boundary behavior (`package.json:14-16`).
- The scheduled automation layer is installed but globally disabled; enabling it changes operational
  behavior and may enable paid summaries/workflows (`automations/registry.json:2-9`,
  `automations/registry.json:40-57`).
- Cross-cutting instructions stay in `AGENTS.md`; capability specifications, QA evidence, and domain
  code must be loaded on demand, with a 4,000-token static-context budget
  (`docs/adr/ADR-0002-context-architecture.md:14-18`, `docs/context-architecture.md:33-48`).

## Reconciliation with the authored architecture docs

- **Aligned:** the implemented toolchain already matches the accepted Node.js 22+, strict TypeScript,
  Vitest, and ESLint choices (`docs/adr/ADR-0001-application-stack.md:14-17`, `package.json:6-13`).
- **Not yet materialized:** grammY, MTProto ingestion, SQLite persistence, and durable
  deduplication are target decisions only; none appears in the current runtime source or dependencies
  (`docs/adr/ADR-0001-application-stack.md:16-20`, `package.json:28-36`, `src/index.ts:1`).
- **Context architecture preserved:** this generated map does not replace
  `docs/context-architecture.md` or the ADRs. It records the current implementation while retaining
  their target constraints and progressive-disclosure rules.
