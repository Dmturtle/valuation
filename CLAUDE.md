# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Commands

```bash
npm run dev                     # http://localhost:3000
npm test                        # vitest run (whole suite)
npx vitest run tests/dcf.test.ts            # one file
npx vitest run -t "tv-method-gap"           # one test by name
npm run lint
npm run build
```

Next.js here is 16.x with breaking changes: read `node_modules/next/dist/docs/` before writing Next code (see AGENTS.md). Example: reading `searchParams` in a page must sit under `<Suspense>` or `next build` fails (`app/page.tsx`).

## What this is

A study-group web app that compares three strategy scenarios per company by DCF. Companies: Samsung SDS (cloud first / AI Agent / affiliate SI·ITO) and KT (core telecom defense / AI·cloud·DC / asset monetization). A company = one JSON in `data/companies/` + one scenarios file in `data/scenarios/` + an entry in `data/registry.ts`; scenario ids must be unique across companies because a share link finds its company by scenario id. Example assumptions, not investment advice. No DB, no login; shared state travels in the URL (`?s=` base64url JSON via `lib/urlState.ts`). Design spec and plan: `docs/superpowers/specs/` and `docs/superpowers/plans/`.

## Architecture

- `lib/` is a pure-function calculation core (no React). The pipeline: `types.ts` → `wacc.ts` (CAPM) → `dcf.ts` (`valueScenario`: 5-year FCFF, Gordon and McKinsey value-driver terminal values, mid-year toggle, EV→equity→per share) → layers on top: `sanity.ts` (warning flags), `sensitivity.ts`, `bridge.ts` (one-at-a-time driver decomposition, remainder = "interaction"), `cases.ts` (strategy × Bear/Base/Bull decision matrix: expected value, worst case, minimax regret), `rollForward.ts`, `summary.ts` (rule-based sentences), `exportCsv.ts`.
- Invalid inputs (e.g. WACC ≤ g) throw `ValuationInputError`; callers (`sensitivityGrid`, the dashboard) catch it and show an error instead of crashing. `decodeState` never throws and falls back to defaults.
- `data/companies/*.json` is the sourced fact base, loaded through `lib/company.ts`. Every value carries `kind` (`확인`/`가정`/`미확인`) and `source`; `tests/data.test.ts` fails if a `확인` value has no source. Mark anything not read from a filing/market source as `가정` or `미확인`; never invent numbers.
- `data/scenarios/*.ts` holds per-strategy assumptions (all `가정`) with rationale; `data/cases.ts` holds the external cases and their default 25/50/25 probabilities. Probabilities attach to cases only, never to strategies.
- `components/Dashboard.tsx` is the single client component (company tabs, then all state and editable assumptions per scenario, keyed by company); `app/page.tsx` just feeds it the query string.

## Conventions that matter

- Money is in 억원 (`unit = 1e8`); per-share values are in 원. `netDebt` includes lease liabilities and is negative for net cash.
- The DCF is as of the base-year balance sheet date (2025-12-31) while price/risk-free are later; the UI rolls values forward at cost of equity and says so. Keep that gap visible when changing numbers.
- Tests use a hand-calculated fixture (`tests/fixtures.ts`, EV 1331.25); prefer extending it over snapshotting outputs. Vitest alias `@` → repo root.
- Commit with explicit paths (`git add <files>`), end messages with the Co-Authored-By line from the session's attribution instructions. Do not deploy or open links to others without asking the user.
- Default language for user-facing text and replies is Korean.
- Per-scenario DA ratio is deliberately identical (EBIT comes from margins, so DA only changes FCFF) and CAPEX ≥ DA is enforced by `tests/data.test.ts`. A constant CAPEX ratio also hits the terminal value, which understates investment-heavy strategies (noted in the KT AI·cloud rationale).
