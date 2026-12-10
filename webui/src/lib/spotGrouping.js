function isIdeaSpot(spot) {
  return spot.latitude == null || spot.longitude == null;
}

export function groupSpotsByCategory(spots = [], tripCategories = []) {
  const ideas = [];
  const located = [];

  for (const spot of spots) {
    if (isIdeaSpot(spot)) {
      ideas.push(spot);
    } else {
      located.push(spot);
    }
  }

  const buckets = new Map();
  for (const cat of tripCategories) {
    buckets.set(cat.name, {
      id: `cat-${cat.id ?? cat.name}`,
      label: cat.name,
      color: cat.color || null,
      spots: [],
    });
  }

  const uncategorized = [];

  for (const spot of located) {
    const cats = Array.isArray(spot.categories) ? spot.categories : [];
    if (cats.length === 0) {
      uncategorized.push(spot);
      continue;
    }

    for (const cat of cats) {
      const name = typeof cat === "string" ? cat : cat.name;
      if (!name) continue;
      if (!buckets.has(name)) {
        buckets.set(name, {
          id: `cat-${cat.id ?? name}`,
          label: name,
          color: cat.color || null,
          spots: [],
        });
      }
      buckets.get(name).spots.push(spot);
    }
  }

  const groups = Array.from(buckets.values()).filter((g) => g.spots.length > 0);
  if (uncategorized.length > 0) {
    groups.push({
      id: "cat-uncategorized",
      label: "Uncategorized",
      color: null,
      spots: uncategorized,
    });
  }

  return { groups, ideas };
}

function formatDayLabel(dateStr, index) {
  return `Day ${index + 1} · ${dateStr}`;
}

export function groupSpotsByDay(spots = [], dayPlans = [], tripDates = []) {
  const ideas = [];
  const locatedById = new Map();

  for (const spot of spots) {
    if (isIdeaSpot(spot)) {
      ideas.push(spot);
    } else {
      locatedById.set(spot.id, spot);
    }
  }

  const assignedIds = new Set();
  const orderedDates = tripDates.length > 0 ? tripDates : dayPlans.map((dp) => dp.date);
  const planByDate = new Map(dayPlans.map((dp) => [dp.date, dp]));

  const groups = [];
  orderedDates.forEach((date, idx) => {
    const plan = planByDate.get(date);
    const planSpots = (plan?.spots || [])
      .map((ps) => locatedById.get(ps.id))
      .filter(Boolean);

    if (planSpots.length > 0) {
      for (const s of planSpots) {
        assignedIds.add(s.id);
      }
      groups.push({
        id: `day-${date}`,
        label: formatDayLabel(date, idx),
        date,
        spots: planSpots,
      });
    }
  });

  const unassigned = [];
  for (const spot of locatedById.values()) {
    if (!assignedIds.has(spot.id)) {
      unassigned.push(spot);
    }
  }

  if (unassigned.length > 0) {
    groups.push({
      id: "day-unassigned",
      label: "Unassigned",
      date: null,
      spots: unassigned,
    });
  }

  return { groups, ideas };
}
