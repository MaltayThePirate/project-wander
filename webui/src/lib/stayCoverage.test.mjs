import test from "node:test";
import assert from "node:assert/strict";
import { buildNightCoverage } from "./stayCoverage.js";

test("buildNightCoverage generates night-by-night slots from startDate through night before endDate with shorthand day + M/D labels", () => {
  const nights = buildNightCoverage({
    startDate: "2025-05-12",
    endDate: "2025-05-15",
    accommodations: [],
  });

  assert.equal(nights.length, 3);
  assert.deepEqual(
    nights.map((n) => ({ date: n.date, nextDate: n.nextDate, label: n.label, isCovered: n.isCovered, hasOverlap: n.hasOverlap })),
    [
      { date: "2025-05-12", nextDate: "2025-05-13", label: "Mon 5/12", isCovered: false, hasOverlap: false },
      { date: "2025-05-13", nextDate: "2025-05-14", label: "Tue 5/13", isCovered: false, hasOverlap: false },
      { date: "2025-05-14", nextDate: "2025-05-15", label: "Wed 5/14", isCovered: false, hasOverlap: false },
    ]
  );
});

test("buildNightCoverage maps accommodations to covered nights and leaves gaps uncovered", () => {
  const stayA = { id: 1, name: "Park Hyatt", start_date: "2025-05-12", end_date: "2025-05-14" };
  const stayB = { id: 2, name: "Kyoto Ryokan", start_date: "2025-05-15", end_date: "2025-05-16" };

  const nights = buildNightCoverage({
    startDate: "2025-05-12",
    endDate: "2025-05-16",
    accommodations: [stayA, stayB],
  });

  assert.equal(nights.length, 4);
  assert.deepEqual(nights[0].stays, [stayA]);
  assert.equal(nights[0].isCovered, true);
  assert.deepEqual(nights[1].stays, [stayA]);
  assert.equal(nights[1].isCovered, true);
  assert.deepEqual(nights[2].stays, []);
  assert.equal(nights[2].isCovered, false);
  assert.deepEqual(nights[3].stays, [stayB]);
  assert.equal(nights[3].isCovered, true);
});

test("buildNightCoverage detects overlapping stays on the same night", () => {
  const stayA = { id: 1, name: "Hotel A", start_date: "2025-05-12", end_date: "2025-05-14" };
  const stayB = { id: 2, name: "Hotel B", start_date: "2025-05-13", end_date: "2025-05-15" };

  const nights = buildNightCoverage({
    startDate: "2025-05-12",
    endDate: "2025-05-15",
    accommodations: [stayA, stayB],
  });

  assert.equal(nights[0].hasOverlap, false);
  assert.equal(nights[1].hasOverlap, true);
  assert.deepEqual(nights[1].stays, [stayA, stayB]);
  assert.equal(nights[2].hasOverlap, false);
});

test("buildNightCoverage returns empty array for invalid or empty date windows", () => {
  assert.deepEqual(buildNightCoverage({ startDate: "", endDate: "2025-05-15", accommodations: [] }), []);
  assert.deepEqual(buildNightCoverage({ startDate: "2025-05-15", endDate: "2025-05-15", accommodations: [] }), []);
  assert.deepEqual(buildNightCoverage({ startDate: "2025-05-16", endDate: "2025-05-15", accommodations: [] }), []);
});
