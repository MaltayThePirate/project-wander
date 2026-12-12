export function getSpotDayAssignment(spot, dayPlans = [], tripDates = []) {
  const spotId = spot?.id ?? spot;
  if (spotId == null) {
    return { kind: "none", dayNumbers: [] };
  }

  const planByDate = new Map((dayPlans || []).map((dp) => [dp.date, dp]));
  const dayNumbers = [];

  (tripDates || []).forEach((date, idx) => {
    const plan = planByDate.get(date);
    if (plan?.spots?.some((s) => s.id === spotId)) {
      dayNumbers.push(idx + 1);
    }
  });

  if (dayNumbers.length === 0) {
    return { kind: "none", dayNumbers: [] };
  }
  if (dayNumbers.length === 1) {
    return { kind: "single", dayNumbers };
  }
  return { kind: "multiple", dayNumbers };
}
