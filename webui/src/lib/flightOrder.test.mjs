import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  sortFlightsByArrival,
  sortFlightsByDeparture,
  getMemberColor,
} from "./flightOrder.js";

describe("sortFlightsByArrival", () => {
  it("sorts flights earliest-to-latest by arrival_time without mutating input", () => {
    const flights = [
      { id: 3, user_id: 3, arrival_time: "2026-05-02T18:30:00Z", departure_time: "2026-05-01T14:00:00Z" },
      { id: 1, user_id: 1, arrival_time: "2026-05-01T22:00:00Z", departure_time: "2026-05-01T08:00:00Z" },
      { id: 2, user_id: 2, arrival_time: "2026-05-02T09:15:00Z", departure_time: "2026-05-01T12:00:00Z" },
    ];

    const sorted = sortFlightsByArrival(flights);

    assert.deepEqual(
      sorted.map((f) => f.id),
      [1, 2, 3]
    );
    assert.deepEqual(
      flights.map((f) => f.id),
      [3, 1, 2]
    );
  });

  it("places flights with missing or invalid arrival_time at the end", () => {
    const flights = [
      { id: 10, arrival_time: null, departure_time: "2026-05-01T08:00:00Z" },
      { id: 11, arrival_time: "2026-05-02T10:00:00Z", departure_time: "2026-05-01T10:00:00Z" },
      { id: 12, arrival_time: "invalid-date", departure_time: "2026-05-01T09:00:00Z" },
    ];

    const sorted = sortFlightsByArrival(flights);
    assert.equal(sorted[0].id, 11);
    assert.deepEqual(
      sorted.slice(1).map((f) => f.id),
      [10, 12]
    );
  });

  it("breaks equal arrival_time ties by departure_time then id", () => {
    const flights = [
      { id: 5, arrival_time: "2026-05-02T10:00:00Z", departure_time: "2026-05-01T12:00:00Z" },
      { id: 4, arrival_time: "2026-05-02T10:00:00Z", departure_time: "2026-05-01T10:00:00Z" },
      { id: 2, arrival_time: "2026-05-02T10:00:00Z", departure_time: "2026-05-01T10:00:00Z" },
    ];

    const sorted = sortFlightsByArrival(flights);
    assert.deepEqual(
      sorted.map((f) => f.id),
      [2, 4, 5]
    );
  });
});

describe("sortFlightsByDeparture", () => {
  it("sorts flights earliest-to-latest by departure_time without mutating input", () => {
    const flights = [
      { id: 1, departure_time: "2026-05-10T18:00:00Z", arrival_time: "2026-05-10T11:00:00Z" },
      { id: 2, departure_time: "2026-05-09T09:00:00Z", arrival_time: "2026-05-09T14:00:00Z" },
      { id: 3, departure_time: "2026-05-10T07:30:00Z", arrival_time: "2026-05-10T12:00:00Z" },
    ];

    const sorted = sortFlightsByDeparture(flights);

    assert.deepEqual(
      sorted.map((f) => f.id),
      [2, 3, 1]
    );
    assert.deepEqual(
      flights.map((f) => f.id),
      [1, 2, 3]
    );
  });

  it("places flights with missing departure_time at the end", () => {
    const flights = [
      { id: 1, departure_time: null, arrival_time: "2026-05-09T10:00:00Z" },
      { id: 2, departure_time: "2026-05-10T08:00:00Z", arrival_time: "2026-05-10T12:00:00Z" },
    ];

    const sorted = sortFlightsByDeparture(flights);
    assert.deepEqual(
      sorted.map((f) => f.id),
      [2, 1]
    );
  });
});

describe("getMemberColor", () => {
  it("returns a consistent hex color for a given user id", () => {
    const c1 = getMemberColor(42);
    const c2 = getMemberColor(42);
    assert.equal(c1, c2);
    assert.match(c1, /^#[0-9A-Fa-f]{6}$/);
  });
});
