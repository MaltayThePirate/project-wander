export function reorderSpots(spots, fromIndex, toIndex) {
  if (
    !Array.isArray(spots) ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= spots.length ||
    toIndex >= spots.length ||
    fromIndex === toIndex
  ) {
    return Array.isArray(spots) ? [...spots] : [];
  }
  const next = [...spots];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

export function moveSpot(spots, index, direction) {
  return reorderSpots(spots, index, index + direction);
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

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

export function moveSpotAcrossDays(plansByDate, { fromDate, toDate, spotId, toIndex }) {
  if (!plansByDate || !fromDate || !toDate || spotId == null) {
    return { nextPlansByDate: plansByDate || {}, changedDates: [] };
  }

  const sourceList = Array.isArray(plansByDate[fromDate]) ? plansByDate[fromDate] : [];
  const fromIndex = sourceList.findIndex((s) => s.id === spotId);
  if (fromIndex === -1) {
    return { nextPlansByDate: plansByDate, changedDates: [] };
  }

  if (fromDate === toDate) {
    const rawTarget = toIndex == null ? sourceList.length - 1 : toIndex;
    const clampedIndex = Math.max(0, Math.min(rawTarget, sourceList.length - 1));
    if (clampedIndex === fromIndex) {
      return { nextPlansByDate: plansByDate, changedDates: [] };
    }
    const reordered = reorderSpots(sourceList, fromIndex, clampedIndex);
    return {
      nextPlansByDate: {
        ...plansByDate,
        [fromDate]: reordered,
      },
      changedDates: [fromDate],
    };
  }

  const movedSpot = sourceList[fromIndex];
  const nextSource = sourceList.filter((s) => s.id !== spotId);
  const existingTarget = Array.isArray(plansByDate[toDate]) ? plansByDate[toDate] : [];
  const dedupedTarget = existingTarget.filter((s) => s.id !== spotId);
  const insertAt =
    toIndex == null
      ? dedupedTarget.length
      : Math.max(0, Math.min(toIndex, dedupedTarget.length));
  const nextTarget = [
    ...dedupedTarget.slice(0, insertAt),
    movedSpot,
    ...dedupedTarget.slice(insertAt),
  ];

  return {
    nextPlansByDate: {
      ...plansByDate,
      [fromDate]: nextSource,
      [toDate]: nextTarget,
    },
    changedDates: [fromDate, toDate],
  };
}
