const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatShortDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * Format a YYYY-MM-DD (or ISO) date string as shorthand weekday + M/D (e.g., "Tue 5/13") in UTC.
 */
export function formatShorthandDayLabel(isoDate) {
  if (!isoDate || typeof isoDate !== "string") return "";
  const datePart = isoDate.slice(0, 10);
  const d = new Date(`${datePart}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  const weekday = WEEKDAYS[d.getUTCDay()];
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  return `${weekday} ${month}/${day}`;
}