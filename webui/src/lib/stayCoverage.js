const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * Format a YYYY-MM-DD date string as shorthand weekday + M/D (e.g., "Mon 5/12") in UTC.
 */
export function formatNightLabel(dateStr) {
  if (!dateStr) return "";
  const date = new Date(`${String(dateStr).slice(0, 10)}T00:00:00Z`);
  if (isNaN(date.getTime())) return String(dateStr);
  const weekday = WEEKDAYS[date.getUTCDay()];
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  return `${weekday} ${month}/${day}`;
}

/**
 * Build night-by-night accommodation coverage across the Trip Window
 * (startDate through the night before endDate).
 *
 * @param {object} params
 * @param {string} params.startDate - Trip start date (YYYY-MM-DD)
 * @param {string} params.endDate - Trip end date (YYYY-MM-DD)
 * @param {Array} [params.accommodations] - Trip accommodations
 * @returns {Array<{
 *   date: string,
 *   nextDate: string,
 *   label: string,
 *   stays: Array,
 *   isCovered: boolean,
 *   hasOverlap: boolean
 * }>}
 */
export function buildNightCoverage({ startDate, endDate, accommodations = [] }) {
  if (!startDate || !endDate) return [];

  const start = new Date(`${String(startDate).slice(0, 10)}T00:00:00Z`);
  const end = new Date(`${String(endDate).slice(0, 10)}T00:00:00Z`);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end <= start) {
    return [];
  }

  const normalizedStays = (accommodations || []).map((acc) => {
    const s = String(acc.start_date || acc.check_in_date || "").slice(0, 10);
    const e = String(acc.end_date || acc.check_out_date || "").slice(0, 10);
    return { acc, s, e };
  });

  const nights = [];
  const cur = new Date(start);
  while (cur < end && nights.length < 60) {
    const date = cur.toISOString().slice(0, 10);
    const next = new Date(cur);
    next.setUTCDate(next.getUTCDate() + 1);
    const nextDate = next.toISOString().slice(0, 10);

    const stays = normalizedStays
      .filter(({ s, e }) => {
        if (!s || !e) return false;
        if (s === e) return date === s;
        return date >= s && date < e;
      })
      .map(({ acc }) => acc);

    nights.push({
      date,
      nextDate,
      label: formatNightLabel(date),
      stays,
      isCovered: stays.length > 0,
      hasOverlap: stays.length > 1,
    });

    cur.setUTCDate(cur.getUTCDate() + 1);
  }

  return nights;
}
