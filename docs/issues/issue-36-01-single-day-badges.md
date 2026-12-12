# 01: Single-day number badges in default "Show all days" map view

**Parent:** GitHub Issue #36 — All-Days Map Overview with Day Badges & Single-Day Filtering

**What to build:** Make the Trip map view default to "Show all days", derive each Spot's day assignment state from the Trip's Day Plans (`{ kind: "none" | "single" | "multiple", dayNumbers: number[] }` with 1-based Trip day numbers relative to `start_date`), and render a 1-based day-number badge (`1`, `2`, `3`, …) on single-day Spot pins while leaving unassigned Spots with no day badge.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Pure helper maps a Spot + Trip Day Plans + Trip dates to `{ kind: "none" | "single" | "multiple", dayNumbers: number[] }` (1-indexed from `start_date`), covered by `node:test` unit tests.
- [ ] Map view initializes to "Show all days" by default.
- [ ] Single-day Spots display their 1-based day-number badge (`1`, `2`, `3`, …) on their map pin.
- [ ] Unassigned Spots (0 days) appear on the map with no day badge.
- [ ] Verified end-to-end with Playwright E2E tests in `e2e/tests/map-dayplans.spec.ts`.
