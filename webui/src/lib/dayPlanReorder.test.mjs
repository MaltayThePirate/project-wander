import test from "node:test";
import assert from "node:assert/strict";
import {
  reorderSpots,
  moveSpot,
  formatShorthandDayLabel,
  moveSpotAcrossDays,
} from "./dayPlanReorder.js";

test("reorderSpots moves an item from fromIndex to toIndex", () => {
  const spots = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(
    reorderSpots(spots, 0, 2).map((s) => s.id),
    [2, 3, 1]
  );
  assert.deepEqual(
    reorderSpots(spots, 2, 0).map((s) => s.id),
    [3, 1, 2]
  );
  // original array is not mutated
  assert.deepEqual(
    spots.map((s) => s.id),
    [1, 2, 3]
  );
});

test("reorderSpots returns a shallow copy when indices are equal or out of bounds", () => {
  const spots = [{ id: 1 }, { id: 2 }];
  assert.deepEqual(
    reorderSpots(spots, 1, 1).map((s) => s.id),
    [1, 2]
  );
  assert.deepEqual(
    reorderSpots(spots, -1, 1).map((s) => s.id),
    [1, 2]
  );
  assert.deepEqual(
    reorderSpots(spots, 0, 5).map((s) => s.id),
    [1, 2]
  );
});

test("moveSpot moves a spot up or down by 1 and clamps at boundaries", () => {
  const spots = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.deepEqual(
    moveSpot(spots, 1, -1).map((s) => s.id),
    [2, 1, 3]
  );
  assert.deepEqual(
    moveSpot(spots, 1, 1).map((s) => s.id),
    [1, 3, 2]
  );
  assert.deepEqual(
    moveSpot(spots, 0, -1).map((s) => s.id),
    [1, 2, 3]
  );
  assert.deepEqual(
    moveSpot(spots, 2, 1).map((s) => s.id),
    [1, 2, 3]
  );
});

test("formatShorthandDayLabel formats ISO dates as shorthand weekday + M/D in UTC", () => {
  assert.equal(formatShorthandDayLabel("2025-05-13"), "Tue 5/13");
  assert.equal(formatShorthandDayLabel("2026-06-01"), "Mon 6/1");
  assert.equal(formatShorthandDayLabel("2026-06-03"), "Wed 6/3");
  assert.equal(formatShorthandDayLabel(""), "");
  assert.equal(formatShorthandDayLabel(null), "");
});

test("moveSpotAcrossDays reorders a spot within the same day without mutating input", () => {
  const plans = {
    "2026-06-01": [{ id: 1, name: "A" }, { id: 2, name: "B" }, { id: 3, name: "C" }],
    "2026-06-02": [{ id: 4, name: "D" }],
  };

  const result = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-01",
    spotId: 3,
    toIndex: 0,
  });

  assert.deepEqual(result.changedDates, ["2026-06-01"]);
  assert.deepEqual(
    result.nextPlansByDate["2026-06-01"].map((s) => s.id),
    [3, 1, 2]
  );
  assert.deepEqual(
    result.nextPlansByDate["2026-06-02"].map((s) => s.id),
    [4]
  );
  // Original input is not mutated
  assert.deepEqual(
    plans["2026-06-01"].map((s) => s.id),
    [1, 2, 3]
  );
});

test("moveSpotAcrossDays moves a spot from one day to another at a specific index or end", () => {
  const plans = {
    "2026-06-01": [{ id: 1, name: "A" }, { id: 2, name: "B" }],
    "2026-06-02": [{ id: 3, name: "C" }, { id: 4, name: "D" }],
  };

  const movedAtIndex = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-02",
    spotId: 1,
    toIndex: 1,
  });

  assert.deepEqual(movedAtIndex.changedDates, ["2026-06-01", "2026-06-02"]);
  assert.deepEqual(
    movedAtIndex.nextPlansByDate["2026-06-01"].map((s) => s.id),
    [2]
  );
  assert.deepEqual(
    movedAtIndex.nextPlansByDate["2026-06-02"].map((s) => s.id),
    [3, 1, 4]
  );

  // Append when toIndex is omitted
  const movedToEnd = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-02",
    spotId: 2,
  });
  assert.deepEqual(
    movedToEnd.nextPlansByDate["2026-06-02"].map((s) => s.id),
    [3, 4, 2]
  );
});

test("moveSpotAcrossDays deduplicates when target day already contains the spot", () => {
  const plans = {
    "2026-06-01": [{ id: 1, name: "A" }, { id: 2, name: "B" }],
    "2026-06-02": [{ id: 1, name: "A" }, { id: 3, name: "C" }],
  };

  const result = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-02",
    spotId: 1,
    toIndex: 1,
  });

  assert.deepEqual(result.changedDates, ["2026-06-01", "2026-06-02"]);
  assert.deepEqual(
    result.nextPlansByDate["2026-06-01"].map((s) => s.id),
    [2]
  );
  assert.deepEqual(
    result.nextPlansByDate["2026-06-02"].map((s) => s.id),
    [3, 1]
  );
});

test("moveSpotAcrossDays returns no changes when spot is missing or move is a no-op", () => {
  const plans = {
    "2026-06-01": [{ id: 1, name: "A" }],
    "2026-06-02": [],
  };

  const missing = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-02",
    spotId: 999,
  });
  assert.deepEqual(missing.changedDates, []);

  const samePos = moveSpotAcrossDays(plans, {
    fromDate: "2026-06-01",
    toDate: "2026-06-01",
    spotId: 1,
    toIndex: 0,
  });
  assert.deepEqual(samePos.changedDates, []);
});
