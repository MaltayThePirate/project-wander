import test from "node:test";
import assert from "node:assert/strict";
import { getSpotDayAssignment } from "./spotDayAssignment.js";

test("getSpotDayAssignment returns none when spot is not assigned to any day plan", () => {
  const tripDates = ["2026-06-01", "2026-06-02", "2026-06-03"];
  const dayPlans = [
    { date: "2026-06-01", spots: [{ id: 20 }] },
    { date: "2026-06-02", spots: [] },
  ];
  const spot = { id: 10, name: "Unplanned Spot" };

  assert.deepEqual(getSpotDayAssignment(spot, dayPlans, tripDates), {
    kind: "none",
    dayNumbers: [],
  });
});

test("getSpotDayAssignment returns single with 1-based day number when spot is assigned to one day", () => {
  const tripDates = ["2026-06-01", "2026-06-02", "2026-06-03"];
  const dayPlans = [
    { date: "2026-06-01", spots: [{ id: 20 }] },
    { date: "2026-06-02", spots: [{ id: 10 }] },
  ];
  const spot = { id: 10, name: "Day 2 Spot" };

  assert.deepEqual(getSpotDayAssignment(spot, dayPlans, tripDates), {
    kind: "single",
    dayNumbers: [2],
  });
});

test("getSpotDayAssignment returns multiple with sorted 1-based day numbers and ignores out-of-range dates", () => {
  const tripDates = ["2026-06-01", "2026-06-02", "2026-06-03", "2026-06-04"];
  const dayPlans = [
    { date: "2026-06-04", spots: [{ id: 10 }] },
    { date: "2026-06-01", spots: [{ id: 10 }, { id: 10 }] },
    { date: "2026-06-10", spots: [{ id: 10 }] },
  ];
  const spot = { id: 10, name: "Multi-day Spot" };

  assert.deepEqual(getSpotDayAssignment(spot, dayPlans, tripDates), {
    kind: "multiple",
    dayNumbers: [1, 4],
  });
});
