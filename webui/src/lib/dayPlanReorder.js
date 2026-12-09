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
