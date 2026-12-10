import test from "node:test";
import assert from "node:assert/strict";
import { groupSpotsByCategory, groupSpotsByDay } from "./spotGrouping.js";

test("groupSpotsByCategory groups located spots by category, puts uncategorized last, and separates ideas", () => {
  const tripCategories = [
    { id: 1, name: "Food", color: "#E07A5F" },
    { id: 2, name: "Sights", color: "#3D405B" },
  ];
  const spots = [
    { id: 10, name: "Ramen Shop", latitude: 35.6, longitude: 139.7, categories: [{ id: 1, name: "Food", color: "#E07A5F" }] },
    { id: 11, name: "Tokyo Tower", latitude: 35.65, longitude: 139.74, categories: [{ id: 2, name: "Sights", color: "#3D405B" }] },
    { id: 12, name: "Mystery Alley", latitude: 35.68, longitude: 139.76, categories: [] },
    { id: 13, name: "Maybe Kyoto?", latitude: null, longitude: null, categories: [{ id: 2, name: "Sights", color: "#3D405B" }] },
  ];

  const result = groupSpotsByCategory(spots, tripCategories);

  assert.equal(result.groups.length, 3);
  assert.equal(result.groups[0].label, "Food");
  assert.deepEqual(result.groups[0].spots.map((s) => s.id), [10]);
  assert.equal(result.groups[1].label, "Sights");
  assert.deepEqual(result.groups[1].spots.map((s) => s.id), [11]);
  assert.equal(result.groups[2].label, "Uncategorized");
  assert.deepEqual(result.groups[2].spots.map((s) => s.id), [12]);
  assert.deepEqual(result.ideas.map((s) => s.id), [13]);
});

test("groupSpotsByDay groups located spots by assigned day, supports multi-day placement, puts unassigned at bottom, and separates ideas", () => {
  const tripDates = ["2026-04-01", "2026-04-02", "2026-04-03"];
  const dayPlans = [
    { date: "2026-04-01", spots: [{ id: 10 }, { id: 11 }] },
    { date: "2026-04-02", spots: [{ id: 11 }] },
    { date: "2026-04-03", spots: [] },
  ];
  const spots = [
    { id: 10, name: "Ramen Shop", latitude: 35.6, longitude: 139.7 },
    { id: 11, name: "Tokyo Tower", latitude: 35.65, longitude: 139.74 },
    { id: 12, name: "Unscheduled Park", latitude: 35.68, longitude: 139.76 },
    { id: 13, name: "Maybe Kyoto?", latitude: null, longitude: null },
  ];

  const result = groupSpotsByDay(spots, dayPlans, tripDates);

  assert.equal(result.groups.length, 3);
  assert.equal(result.groups[0].date, "2026-04-01");
  assert.deepEqual(result.groups[0].spots.map((s) => s.id), [10, 11]);
  assert.equal(result.groups[1].date, "2026-04-02");
  assert.deepEqual(result.groups[1].spots.map((s) => s.id), [11]);
  assert.equal(result.groups[2].label, "Unassigned");
  assert.deepEqual(result.groups[2].spots.map((s) => s.id), [12]);
  assert.deepEqual(result.ideas.map((s) => s.id), [13]);
});
