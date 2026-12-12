# 02: Multi-day icon badge with hover Day Chips Footer and Spot popover schedule

**Parent:** GitHub Issue #36 — All-Days Map Overview with Day Badges & Single-Day Filtering

**What to build:** Spots assigned to 2+ days display a single "multiple days" icon badge on their map pin instead of a list of numbers. Hovering any Spot pin preserves the existing hover card hierarchy (Spot name, category stamps, address, note) and upgrades the bottom footer to **Variant A (Day Chips Footer)**: wrapping pill chips formatted as `Day N · <short date>` (e.g., `Day 1 · May 12`), or a subtle `"Not assigned to a day"` line when unassigned. When a single day is selected, all assigned days still appear in the hover footer with the currently focused day highlighted. The Spot popover also displays the assigned days.

**Blocked by:** 01: Single-day number badges in default "Show all days" map view

**Status:** ready-for-agent

- [ ] Spots assigned to 2+ days render a single "multiple days" icon badge on their map pin (not a list of numbers).
- [ ] Hovering a Spot pin preserves Spot name, category stamps, address, and note, and displays wrapping `Day N · <short date>` chips in the footer (or `"Not assigned to a day"` if unassigned).
- [ ] In single-day focus mode, hovering a multi-day Spot lists all assigned days with the focused day highlighted.
- [ ] The Spot detail popover also displays the Spot's assigned days.
- [ ] Verified end-to-end with Playwright E2E tests in `e2e/tests/map-dayplans.spec.ts`.
