import test from "node:test";
import assert from "node:assert/strict";
import { getDayContext } from "./dayContext.js";

test("getDayContext returns empty arrays when no accommodations or flights match", () => {
  const result = getDayContext({
    date: "2026-05-02",
    accommodations: [
      { id: 1, name: "Hotel A", start_date: "2026-05-05", end_date: "2026-05-08" },
    ],
    flights: [
      {
        id: 1,
        is_mine: true,
        flight_number: "UA 100",
        departure_airport: "SFO",
        arrival_airport: "NRT",
        departure_time: "2026-05-01T10:00:00Z",
        arrival_time: "2026-05-01T14:00:00Z",
      },
    ],
  });

  assert.deepEqual(result, { accommodations: [], flights: [] });
});

test("getDayContext matches accommodations covering the selected date (inclusive)", () => {
  const acc1 = { id: 1, name: "Shinjuku Granbell", start_date: "2026-05-01", end_date: "2026-05-04" };
  const acc2 = { id: 2, name: "Kyoto Ryokan", start_date: "2026-05-04", end_date: "2026-05-07" };

  assert.deepEqual(
    getDayContext({ date: "2026-05-01", accommodations: [acc1, acc2], flights: [] }).accommodations,
    [acc1]
  );
  assert.deepEqual(
    getDayContext({ date: "2026-05-04", accommodations: [acc1, acc2], flights: [] }).accommodations,
    [acc1, acc2]
  );
});

test("getDayContext matches only is_mine flights departing or arriving on the selected date", () => {
  const myDep = {
    id: 1,
    is_mine: true,
    flight_number: "NH 105",
    departure_airport: "LAX",
    arrival_airport: "HND",
    departure_time: "2026-05-01T11:30:00Z",
    arrival_time: "2026-05-02T15:00:00Z",
  };
  const otherFlight = {
    id: 2,
    is_mine: false,
    flight_number: "JL 61",
    departure_airport: "LAX",
    arrival_airport: "NRT",
    departure_time: "2026-05-01T12:00:00Z",
    arrival_time: "2026-05-02T16:00:00Z",
  };

  assert.deepEqual(
    getDayContext({ date: "2026-05-01", accommodations: [], flights: [myDep, otherFlight] }).flights,
    [myDep]
  );
  assert.deepEqual(
    getDayContext({ date: "2026-05-02", accommodations: [], flights: [myDep, otherFlight] }).flights,
    [myDep]
  );
});
