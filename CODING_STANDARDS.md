# Coding Standards

Consulted during code review to catch judgement-level regressions that automated linters cannot enforce.

## Cross-view parity
- When replacing or modifying an interaction pattern (e.g. Spot creation, Delete confirmation, Day strip labels, Category management), check **both** List View (`webui/src/app/trips/[tripId]/page.jsx`) and Map View (`webui/src/components/trip/MapView.jsx`) so neither view is left on a legacy pattern.
- Verify the corresponding `e2e/tests/*.spec.ts` passes after any UI or API contract change.

## E2E test resilience
- Prefer `data-testid` attributes on interactive controls and list containers targeted by Playwright tests over brittle copy, placeholder, or pixel-width assertions.
- Scope assertions to their container (`panel.getByTestId(...)`) and use `{ exact: true }` when a Spot or Accommodation name can also appear inside an address or badge.
