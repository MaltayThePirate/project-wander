# 03: Single-day focus mode and "Show all days" toggle

**Parent:** GitHub Issue #36 — All-Days Map Overview with Day Badges & Single-Day Filtering

**What to build:** Selecting a specific day from the map's day selector highlights that day's Spots (including multi-day Spots scheduled on that day) at full contrast while visually greying out (desaturating/dimming) all other Spots. Switching back to "Show all days" restores the full overlapped overview with all day badges visible.

**Blocked by:** 01: Single-day number badges in default "Show all days" map view, 02: Multi-day icon badge with hover Day Chips Footer and Spot popover schedule

**Status:** ready-for-agent

- [ ] Selecting a specific day highlights all Spots assigned to that day (single-day and multi-day) at full contrast.
- [ ] All Spots not assigned to the selected day (other days and unassigned) are visually greyed out / dimmed.
- [ ] Switching back to "Show all days" restores full contrast and day badges for all Spots.
- [ ] Verified end-to-end with Playwright E2E tests in `e2e/tests/map-dayplans.spec.ts`.
