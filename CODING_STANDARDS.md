# Coding Standards

Consulted during code review to catch judgement-level regressions that automated linters cannot enforce.

## Map Workspace consistency
- When adding or modifying a shared domain concept (e.g., Member colors, shorthand day+date labels, Category colors, or Spot/Stay focus), use a single shared helper across all 4 sidebar tabs (`Spots`, `Stays`, `Plans`, `Flights`) and Map pins rather than duplicating formatting or color palettes.
- Verify the corresponding `e2e/tests/*.spec.ts` passes after any UI or API contract change.

## E2E test resilience
- Prefer `data-testid` attributes on interactive controls and list containers targeted by Playwright tests over brittle copy, placeholder, or pixel-width assertions.
- Scope assertions to their container (`panel.getByTestId(...)`) and use `{ exact: true }` when a Spot or Accommodation name can also appear inside an address or badge.
