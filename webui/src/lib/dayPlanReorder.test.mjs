import test from "node:test";
import assert from "node:assert/strict";
import { reorderSpots, moveSpot } from "./dayPlanReorder.js";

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
