import test from "node:test";
import assert from "node:assert/strict";
import {
  buildSpotMemberDays,
  getMemberIconStackData,
  buildLayeredDaySpots,
  isSpotEmphasizedOnMap,
} from "./memberCoordination.js";

const MEMBERS = [
  { id: 1, name: "Alice Chen", email: "alice@example.com" },
  { id: 2, name: "Bob Smith", email: "bob@example.com" },
  { id: 3, name: "Charlie Day", email: "charlie@example.com" },
];

const RAW_DATES = ["2026-05-12", "2026-05-13", "2026-05-14"];

const SPOT_A = { id: 101, name: "Senso-ji" };
const SPOT_B = { id: 102, name: "Tsukiji Market" };
const SPOT_C = { id: 103, name: "Shibuya Sky" };

const ALL_MEMBERS_DAY_PLANS = [
  {
    member: MEMBERS[0],
    dayPlans: [
      { date: "2026-05-12", spots: [SPOT_A] },
      { date: "2026-05-13", spots: [SPOT_B] },
    ],
  },
  {
    member: MEMBERS[1],
    dayPlans: [
      { date: "2026-05-12", spots: [SPOT_A, SPOT_C] },
    ],
  },
  {
    member: MEMBERS[2],
    dayPlans: [
      { date: "2026-05-13", spots: [SPOT_A] },
    ],
  },
];

test("buildSpotMemberDays maps each spot to member planned days with initials and shorthand day labels", () => {
  const map = buildSpotMemberDays(ALL_MEMBERS_DAY_PLANS, RAW_DATES);

  assert.equal(map[101].length, 3);
  assert.equal(map[101][0].name, "Alice Chen");
  assert.equal(map[101][0].initials, "A");
  assert.equal(map[101][0].date, "2026-05-12");
  assert.equal(map[101][0].dayLabel, "Tue 5/12");

  assert.equal(map[101][1].name, "Bob Smith");
  assert.equal(map[101][1].date, "2026-05-12");

  assert.equal(map[101][2].name, "Charlie Day");
  assert.equal(map[101][2].date, "2026-05-13");
  assert.equal(map[101][2].dayLabel, "Wed 5/13");

  assert.equal(map[102].length, 1);
  assert.equal(map[103].length, 1);
  assert.equal(map[103][0].name, "Bob Smith");
});

test("getMemberIconStackData caps visible badges at 2 and computes +N overflow", () => {
  const map = buildSpotMemberDays(ALL_MEMBERS_DAY_PLANS, RAW_DATES);

  const stack3 = getMemberIconStackData(map[101], 2);
  assert.equal(stack3.visible.length, 2);
  assert.equal(stack3.overflow, 1);
  assert.equal(stack3.entries.length, 3);

  const stack1 = getMemberIconStackData(map[102], 2);
  assert.equal(stack1.visible.length, 1);
  assert.equal(stack1.overflow, 0);
});

test("buildLayeredDaySpots returns only current member spots when showEveryone is false", () => {
  const rows = buildLayeredDaySpots({
    date: "2026-05-12",
    mySpots: [SPOT_A],
    allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
    showEveryone: false,
  });

  assert.deepEqual(
    rows.map((r) => ({ id: r.spot.id, inMyPlan: r.inMyPlan })),
    [{ id: 101, inMyPlan: true }]
  );
});

test("buildLayeredDaySpots layers other members' spots without duplicates and marks inMyPlan accurately when showEveryone is true", () => {
  const rows = buildLayeredDaySpots({
    date: "2026-05-12",
    mySpots: [SPOT_A],
    allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
    showEveryone: true,
  });

  assert.deepEqual(
    rows.map((r) => ({ id: r.spot.id, inMyPlan: r.inMyPlan })),
    [
      { id: 101, inMyPlan: true },
      { id: 103, inMyPlan: false },
    ]
  );
});

test("isSpotEmphasizedOnMap respects showEveryone for selected day", () => {
  const myPlanByDate = {
    "2026-05-12": [SPOT_A],
    "2026-05-13": [SPOT_B],
  };

  // Day 0 (2026-05-12): SPOT_C is only in Bob's plan
  assert.equal(
    isSpotEmphasizedOnMap({
      spotId: 103,
      selectedDateIdx: 0,
      rawDates: RAW_DATES,
      myPlanByDate,
      allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
      showEveryone: false,
    }),
    false
  );

  assert.equal(
    isSpotEmphasizedOnMap({
      spotId: 103,
      selectedDateIdx: 0,
      rawDates: RAW_DATES,
      myPlanByDate,
      allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
      showEveryone: true,
    }),
    true
  );

  // SPOT_B is on 2026-05-13, not 2026-05-12, so still not emphasized on Day 0 even with showEveryone
  assert.equal(
    isSpotEmphasizedOnMap({
      spotId: 102,
      selectedDateIdx: 0,
      rawDates: RAW_DATES,
      myPlanByDate,
      allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
      showEveryone: true,
    }),
    false
  );

  // All Days (selectedDateIdx === null) emphasizes all spots
  assert.equal(
    isSpotEmphasizedOnMap({
      spotId: 102,
      selectedDateIdx: null,
      rawDates: RAW_DATES,
      myPlanByDate,
      allMembersDayPlans: ALL_MEMBERS_DAY_PLANS,
      showEveryone: false,
    }),
    true
  );
});
