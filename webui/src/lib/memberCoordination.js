import { formatShorthandDayLabel } from "./format.js";

export const MEMBER_PALETTE = [
  "#2B6E6E", // teal
  "#B8462F", // rust
  "#C98A2E", // gold
  "#7A4FA3", // purple
  "#3E7A3E", // forest
  "#2F5D8C", // slate blue
];

export function getMemberColor(userId = 0) {
  const idx = Math.abs(Number(userId) || 0) % MEMBER_PALETTE.length;
  return MEMBER_PALETTE[idx];
}

export function getMemberInitials(member) {
  const label = (member?.name || member?.email || "?").trim();
  return label.slice(0, 1).toUpperCase() || "?";
}

export function buildSpotMemberDays(allMembersDayPlans = [], rawDates = []) {
  const result = {};
  const validDates = Array.isArray(rawDates) && rawDates.length > 0 ? new Set(rawDates) : null;

  (allMembersDayPlans || []).forEach((entry, memberIdx) => {
    const member = entry?.member;
    if (!member) return;
    const color = getMemberColor(member.id ?? memberIdx);
    const initials = getMemberInitials(member);
    const name = member.name || member.email || `Member ${member.id}`;

    (entry.dayPlans || []).forEach((dp) => {
      if (!dp?.date) return;
      if (validDates && !validDates.has(dp.date)) return;
      const dayLabel = formatShorthandDayLabel(dp.date) || dp.date;

      (dp.spots || []).forEach((spot) => {
        if (!spot || spot.id == null) return;
        if (!result[spot.id]) result[spot.id] = [];
        const alreadyRecorded = result[spot.id].some(
          (item) => item.memberId === member.id && item.date === dp.date
        );
        if (!alreadyRecorded) {
          result[spot.id].push({
            memberId: member.id,
            name,
            initials,
            color,
            date: dp.date,
            dayLabel,
          });
        }
      });
    });
  });

  return result;
}

export function getMemberIconStackData(memberDays = [], maxVisible = 2) {
  const entries = Array.isArray(memberDays) ? memberDays : [];
  const visible = entries.slice(0, maxVisible);
  const overflow = Math.max(0, entries.length - visible.length);
  return { visible, overflow, entries };
}

export function buildLayeredDaySpots({
  date,
  mySpots = [],
  allMembersDayPlans = [],
  showEveryone = false,
}) {
  const rows = (mySpots || []).map((spot) => ({ spot, inMyPlan: true }));
  if (!showEveryone) return rows;

  const seenIds = new Set(rows.map((r) => r.spot.id));

  (allMembersDayPlans || []).forEach((entry) => {
    const dp = (entry?.dayPlans || []).find((d) => d.date === date);
    if (!dp) return;
    const ordered = (dp.spots || []).slice().sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    ordered.forEach((spot) => {
      if (!spot || spot.id == null || seenIds.has(spot.id)) return;
      seenIds.add(spot.id);
      rows.push({ spot, inMyPlan: false });
    });
  });

  return rows;
}

export function isSpotEmphasizedOnMap({
  spotId,
  selectedDateIdx,
  rawDates = [],
  myPlanByDate = {},
  allMembersDayPlans = [],
  showEveryone = false,
}) {
  if (selectedDateIdx === null || selectedDateIdx === undefined) return true;
  const date = rawDates[selectedDateIdx];
  if (!date) return true;

  const inMyDay = (myPlanByDate[date] || []).some((s) => s.id === spotId);
  if (inMyDay) return true;
  if (!showEveryone) return false;

  return (allMembersDayPlans || []).some((entry) => {
    const dp = (entry?.dayPlans || []).find((d) => d.date === date);
    return Boolean(dp && (dp.spots || []).some((s) => s.id === spotId));
  });
}
