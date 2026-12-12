const MEMBER_PALETTE = [
  "#2B6E6E", // teal
  "#B8462F", // rust
  "#C98A2E", // gold
  "#7A4FA3", // purple
  "#3E7A3E", // forest
  "#2F5D8C", // slate blue
];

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

export function getMemberColor(userId) {
  const idx = Math.abs(Number(userId) || 0) % MEMBER_PALETTE.length;
  return MEMBER_PALETTE[idx];
}
