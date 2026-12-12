import { MEMBER_PALETTE, getMemberColor } from "./memberCoordination.js";

export { MEMBER_PALETTE, getMemberColor };

function toTimestamp(isoStr) {
  if (!isoStr) return Number.POSITIVE_INFINITY;
  const ms = Date.parse(isoStr);
  return Number.isNaN(ms) ? Number.POSITIVE_INFINITY : ms;
}

function compareFlights(a, b, primaryField, secondaryField) {
  const primaryDiff = toTimestamp(a?.[primaryField]) - toTimestamp(b?.[primaryField]);
  if (primaryDiff !== 0) return primaryDiff;

  const secondaryDiff = toTimestamp(a?.[secondaryField]) - toTimestamp(b?.[secondaryField]);
  if (secondaryDiff !== 0) return secondaryDiff;

  return (Number(a?.id) || 0) - (Number(b?.id) || 0);
}

export function sortFlightsByArrival(flights) {
  if (!Array.isArray(flights)) return [];
  return [...flights].sort((a, b) => compareFlights(a, b, "arrival_time", "departure_time"));
}

export function sortFlightsByDeparture(flights) {
  if (!Array.isArray(flights)) return [];
  return [...flights].sort((a, b) => compareFlights(a, b, "departure_time", "arrival_time"));
}
