"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Plus, X, Check, Bed, Plane, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import { apiGet, apiPut } from "@/lib/api";
import { getDayContext } from "@/lib/dayContext";
import { reorderSpots, moveSpot } from "@/lib/dayPlanReorder";

export default function DayPlanTab({ trip, spots = [], memberId }) {
  const queryClient = useQueryClient();
  const [selectedDateIdx, setSelectedDateIdx] = useState(0);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [draggedIdx, setDraggedIdx] = useState(null);
  const [dragOverIdx, setDragOverIdx] = useState(null);
  const [dragPreviewSpots, setDragPreviewSpots] = useState(null);

  const tripDatesInfo = useMemo(() => {
    if (!trip?.start_date || !trip?.end_date) return null;
    const rawDates = [];
    const formattedDates = [];
    const curr = new Date(trip.start_date);
    const end = new Date(trip.end_date);
    while (curr <= end) {
      const iso = curr.toISOString().split("T")[0];
      rawDates.push(iso);
      const formatted = curr.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      formattedDates.push(formatted);
      curr.setUTCDate(curr.getUTCDate() + 1);
    }
    return { rawDates, formattedDates };
  }, [trip]);

  const rawDates = tripDatesInfo?.rawDates || [];
  const formattedDates = tripDatesInfo?.formattedDates || [];
  const safeIdx = selectedDateIdx < rawDates.length ? selectedDateIdx : 0;
  const selectedRawDate = rawDates[safeIdx] || null;
  const selectedFormattedDate = formattedDates[safeIdx] || "";

  const dayPlanQuery = useQuery({
    queryKey: ["trip", trip?.id, "day-plan", memberId, selectedRawDate],
    queryFn: () => apiGet(`/trips/${trip.id}/day-plans/${memberId}/${selectedRawDate}`),
    enabled: Boolean(trip?.id && memberId && selectedRawDate),
  });

  const categoriesQuery = useQuery({
    queryKey: ["trip", trip?.id, "categories"],
    queryFn: () => apiGet(`/trips/${trip.id}/categories`),
    enabled: Boolean(trip?.id),
  });

  const updateDayPlanMutation = useMutation({
    mutationFn: (nextSpots) =>
      apiPut(`/trips/${trip.id}/day-plans/${memberId}/${selectedRawDate}`, {
        spots: nextSpots.map((s, idx) => ({ spot_id: s.id, rank: idx })),
      }),
    onMutate: async (nextSpots) => {
      const queryKey = ["trip", trip?.id, "day-plan", memberId, selectedRawDate];
      await queryClient.cancelQueries({ queryKey });
      const previousDayPlan = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => ({
        ...(old || {}),
        spots: nextSpots,
      }));
      return { previousDayPlan, queryKey };
    },
    onError: (_err, _nextSpots, context) => {
      if (context?.queryKey) {
        queryClient.setQueryData(context.queryKey, context.previousDayPlan);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", trip?.id, "day-plans", memberId] });
      queryClient.invalidateQueries({ queryKey: ["trip", trip?.id, "day-plan"] });
    },
  });

  const accommodationsQuery = useQuery({
    queryKey: ["trip", trip?.id, "accommodations"],
    queryFn: () => apiGet(`/trips/${trip.id}/accommodations`),
    enabled: Boolean(trip?.id),
  });

  const flightQuery = useQuery({
    queryKey: ["trip", trip?.id, "flights"],
    queryFn: () => apiGet(`/trips/${trip.id}/flights`),
    enabled: Boolean(trip?.id),
  });

  const { accommodations: dayAccommodations, flights: dayFlights } = useMemo(
    () =>
      getDayContext({
        date: selectedRawDate,
        accommodations: accommodationsQuery.data ?? [],
        flights: Array.isArray(flightQuery.data) ? flightQuery.data : [],
      }),
    [selectedRawDate, accommodationsQuery.data, flightQuery.data]
  );
  if (!tripDatesInfo || rawDates.length === 0) {
    return (
      <div
        style={{
          padding: "40px 24px",
          color: "var(--color-muted)",
          fontSize: "14px",
          textAlign: "center",
        }}
      >
        Trip start and end dates are required to view the Day Plan.
      </div>
    );
  }

  const plannedSpots = dayPlanQuery.data?.spots || [];
  const plannedSpotIds = new Set(plannedSpots.map((s) => s.id));
  const categories = categoriesQuery.data || [];
  const masterSpots = spots;
  const filteredMasterSpots = selectedCategoryId
    ? masterSpots.filter((s) => (s.categories || []).some((c) => c.id === selectedCategoryId))
    : masterSpots;

  const handleAddSpotToPlan = (spot) => {
    if (plannedSpotIds.has(spot.id) || updateDayPlanMutation.isPending) return;
    updateDayPlanMutation.mutate([...plannedSpots, spot]);
  };

  const handleRemoveSpotFromPlan = (spotId) => {
    if (updateDayPlanMutation.isPending) return;
    updateDayPlanMutation.mutate(plannedSpots.filter((s) => s.id !== spotId));
  };

  return (
    <div>
      {/* Date Chips */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          overflowX: "auto",
          paddingBottom: "8px",
          marginBottom: "16px",
        }}
      >
        {rawDates.map((iso, idx) => {
          const isSelected = idx === safeIdx;
          return (
            <button
              key={iso}
              type="button"
              onClick={() => setSelectedDateIdx(idx)}
              style={{
                padding: "6px 14px",
                borderRadius: "999px",
                border: isSelected
                  ? "1.5px solid var(--color-ink)"
                  : "1px solid var(--color-border)",
                background: isSelected ? "var(--color-ink)" : "transparent",
                color: isSelected ? "#fff" : "var(--color-ink)",
                fontSize: "13px",
                fontWeight: isSelected ? 600 : 400,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {formattedDates[idx]}
            </button>
          );
        })}
      </div>

      {/* Context Strip: Accommodations & Flights */}
      {(dayAccommodations.length > 0 || dayFlights.length > 0) && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "8px",
            marginBottom: "16px",
          }}
        >
          {dayAccommodations.map((acc) => (
            <span
              key={`acc-${acc.id}`}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "4px 10px",
                borderRadius: "999px",
                border: "1px solid var(--color-border)",
                background: "var(--color-surface, rgba(0, 0, 0, 0.03))",
                color: "var(--color-muted)",
                fontSize: "12px",
                fontWeight: 500,
              }}
            >
              <Bed size={13} />
              <span>{acc.name}</span>
            </span>
          ))}
          {dayFlights.map((flight) => {
            const route =
              flight.departure_airport && flight.arrival_airport
                ? `${flight.departure_airport} → ${flight.arrival_airport}`
                : null;
            const label = [flight.flight_number, route].filter(Boolean).join(" · ") || "Flight";
            return (
              <span
                key={`flight-${flight.id}`}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  border: "1px solid var(--color-border)",
                  background: "var(--color-surface, rgba(0, 0, 0, 0.03))",
                  color: "var(--color-muted)",
                  fontSize: "12px",
                  fontWeight: 500,
                }}
              >
                <Plane size={13} />
                <span>{label}</span>
              </span>
            );
          })}
        </div>
      )}

      {/* Day Plan Content */}
      {dayPlanQuery.isLoading ? (
        <div
          style={{
            padding: "40px 24px",
            color: "var(--color-muted)",
            fontSize: "14px",
            textAlign: "center",
          }}
        >
          Loading plan for {selectedFormattedDate}...
        </div>
      ) : plannedSpots.length === 0 ? (
        <div
          style={{
            border: "1px dashed var(--color-border)",
            borderRadius: "12px",
            padding: "48px 24px",
            textAlign: "center",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "12px",
          }}
        >
          <Calendar size={28} style={{ color: "var(--color-muted)" }} />
          <div style={{ fontSize: "15px", fontWeight: 600, color: "var(--color-ink)" }}>
            No spots planned for {selectedFormattedDate}
          </div>
          <div style={{ fontSize: "13px", color: "var(--color-muted)", maxWidth: "320px" }}>
            Add spots from your trip list to start building your itinerary for this day.
          </div>
          <button
            type="button"
            onClick={() => setIsPickerOpen(true)}
            style={{
              marginTop: "4px",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              borderRadius: "8px",
              border: "none",
              background: "var(--color-ink)",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            <Plus size={15} />
            Add Spot
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "4px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-ink)" }}>
              {selectedFormattedDate} ({plannedSpots.length}{" "}
              {plannedSpots.length === 1 ? "spot" : "spots"})
            </div>
            <button
              type="button"
              onClick={() => setIsPickerOpen((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 12px",
                borderRadius: "8px",
                border: "none",
                background: "var(--color-ink)",
                color: "#fff",
                fontSize: "13px",
                fontWeight: 500,
                cursor: "pointer",
              }}
            >
              <Plus size={14} />
              Add Spot
            </button>
          </div>

          {(dragPreviewSpots ?? plannedSpots).map((spot, idx, list) => {
            const spotCategories = spot.categories || [];
            const isFirst = idx === 0;
            const isLast = idx === list.length - 1;
            const isDragging = draggedIdx === idx;
            return (
              <div
                key={spot.id}
                draggable
                onDragStart={(e) => {
                  setDraggedIdx(idx);
                  setDragPreviewSpots(plannedSpots);
                  e.dataTransfer.effectAllowed = "move";
                  e.dataTransfer.setData("text/plain", String(idx));
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (draggedIdx !== null && draggedIdx !== idx) {
                    setDragPreviewSpots((prev) => reorderSpots(prev ?? plannedSpots, draggedIdx, idx));
                    setDraggedIdx(idx);
                  }
                  if (dragOverIdx !== idx) {
                    setDragOverIdx(idx);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const nextSpots = dragPreviewSpots;
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                  setDragPreviewSpots(null);
                  if (nextSpots && nextSpots.some((s, i) => s.id !== plannedSpots[i]?.id)) {
                    updateDayPlanMutation.mutate(nextSpots);
                  }
                }}
                onDragEnd={() => {
                  setDraggedIdx(null);
                  setDragOverIdx(null);
                  setDragPreviewSpots(null);
                }}
                style={{
                  border: isDragging
                    ? "1px solid var(--color-ink)"
                    : "1px solid var(--color-border)",
                  borderRadius: "10px",
                  padding: "10px 14px",
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  opacity: isDragging ? 0.5 : 1,
                  background: isDragging ? "var(--color-surface-muted, #f9fafb)" : "transparent",
                  transition: "transform 150ms ease, opacity 150ms ease, border-color 150ms ease",
                }}
              >
                <span
                  aria-hidden="true"
                  title="Drag to reorder"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    color: "var(--color-muted)",
                    cursor: "grab",
                    flexShrink: 0,
                  }}
                >
                  <GripVertical size={16} />
                </span>
                <span
                  style={{
                    width: "24px",
                    height: "24px",
                    borderRadius: "999px",
                    background: "var(--color-ink)",
                    color: "#fff",
                    fontSize: "12px",
                    fontWeight: 600,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  {idx + 1}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <span style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-ink)" }}>
                      {spot.name}
                    </span>
                    {spotCategories.map((cat) => (
                      <span
                        key={cat.id}
                        style={{
                          fontSize: "11px",
                          fontWeight: 500,
                          padding: "2px 8px",
                          borderRadius: "999px",
                          background: cat.color ? `${cat.color}20` : "var(--color-surface-muted, #f3f4f6)",
                          color: cat.color || "var(--color-ink)",
                          border: `1px solid ${cat.color ? `${cat.color}40` : "var(--color-border)"}`,
                        }}
                      >
                        {cat.name}
                      </span>
                    ))}
                  </div>
                  {spot.note && (
                    <div
                      style={{
                        fontSize: "12px",
                        color: "var(--color-muted)",
                        fontStyle: "italic",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        marginTop: "2px",
                      }}
                    >
                      {spot.note}
                    </div>
                  )}
                </div>
                <div style={{ display: "inline-flex", alignItems: "center", gap: "2px", flexShrink: 0 }}>
                  <button
                    type="button"
                    disabled={isFirst}
                    onClick={() => updateDayPlanMutation.mutate(moveSpot(plannedSpots, idx, -1))}
                    aria-label={`Move ${spot.name} up`}
                    title="Move up"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      border: "none",
                      background: "transparent",
                      color: isFirst ? "var(--color-border)" : "var(--color-muted)",
                      cursor: isFirst ? "not-allowed" : "pointer",
                    }}
                  >
                    <ChevronUp size={15} />
                  </button>
                  <button
                    type="button"
                    disabled={isLast}
                    onClick={() => updateDayPlanMutation.mutate(moveSpot(plannedSpots, idx, 1))}
                    aria-label={`Move ${spot.name} down`}
                    title="Move down"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      width: "26px",
                      height: "26px",
                      borderRadius: "6px",
                      border: "none",
                      background: "transparent",
                      color: isLast ? "var(--color-border)" : "var(--color-muted)",
                      cursor: isLast ? "not-allowed" : "pointer",
                    }}
                  >
                    <ChevronDown size={15} />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveSpotFromPlan(spot.id)}
                  disabled={updateDayPlanMutation.isPending}
                  aria-label={`Remove ${spot.name} from day plan`}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--color-muted)",
                    cursor: "pointer",
                    padding: "4px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "6px",
                    flexShrink: 0,
                  }}
                >
                  <X size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Lightweight Spot Picker */}
      {isPickerOpen && (
        <div
          style={{
            marginTop: "16px",
            border: "1px solid var(--color-border)",
            borderRadius: "12px",
            padding: "16px",
            background: "var(--color-surface, #fff)",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginBottom: "12px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-ink)" }}>
              Add Spot to {selectedFormattedDate}
            </div>
            <button
              type="button"
              onClick={() => setIsPickerOpen(false)}
              aria-label="Close spot picker"
              style={{
                background: "transparent",
                border: "none",
                color: "var(--color-muted)",
                cursor: "pointer",
                padding: "4px",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              <X size={16} />
            </button>
          </div>

          {/* Category Filter Pills */}
          {categories.length > 0 && (
            <div
              style={{
                display: "flex",
                gap: "6px",
                flexWrap: "wrap",
                marginBottom: "12px",
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedCategoryId(null)}
                style={{
                  padding: "4px 10px",
                  borderRadius: "999px",
                  border:
                    selectedCategoryId === null
                      ? "1.5px solid var(--color-ink)"
                      : "1px solid var(--color-border)",
                  background: selectedCategoryId === null ? "var(--color-ink)" : "transparent",
                  color: selectedCategoryId === null ? "#fff" : "var(--color-ink)",
                  fontSize: "12px",
                  fontWeight: selectedCategoryId === null ? 600 : 400,
                  cursor: "pointer",
                }}
              >
                All
              </button>
              {categories.map((cat) => {
                const isSelected = selectedCategoryId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat.id)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: "999px",
                      border: isSelected
                        ? "1.5px solid var(--color-ink)"
                        : "1px solid var(--color-border)",
                      background: isSelected ? "var(--color-ink)" : "transparent",
                      color: isSelected ? "#fff" : "var(--color-ink)",
                      fontSize: "12px",
                      fontWeight: isSelected ? 600 : 400,
                      cursor: "pointer",
                    }}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Master List Spots */}
          {filteredMasterSpots.length === 0 ? (
            <div
              style={{
                padding: "20px",
                textAlign: "center",
                fontSize: "13px",
                color: "var(--color-muted)",
              }}
            >
              No spots match this filter.
            </div>
          ) : (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "6px",
                maxHeight: "260px",
                overflowY: "auto",
              }}
            >
              {filteredMasterSpots.map((spot) => {
                const isAlreadyAdded = plannedSpotIds.has(spot.id);
                return (
                  <button
                    key={spot.id}
                    type="button"
                    disabled={isAlreadyAdded || updateDayPlanMutation.isPending}
                    onClick={() => handleAddSpotToPlan(spot)}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "10px",
                      padding: "8px 12px",
                      borderRadius: "8px",
                      border: "1px solid var(--color-border)",
                      background: isAlreadyAdded ? "var(--color-surface-muted, #f9fafb)" : "transparent",
                      color: isAlreadyAdded ? "var(--color-muted)" : "var(--color-ink)",
                      cursor: isAlreadyAdded ? "default" : "pointer",
                      textAlign: "left",
                      width: "100%",
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: "13px", fontWeight: 500 }}>{spot.name}</div>
                      {(spot.categories || []).length > 0 && (
                        <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "2px" }}>
                          {spot.categories.map((cat) => (
                            <span
                              key={cat.id}
                              style={{
                                fontSize: "10px",
                                padding: "1px 6px",
                                borderRadius: "999px",
                                background: "var(--color-surface-muted, #f3f4f6)",
                                color: "var(--color-muted)",
                              }}
                            >
                              {cat.name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {isAlreadyAdded ? (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          fontSize: "12px",
                          color: "var(--color-muted)",
                          flexShrink: 0,
                        }}
                      >
                        <Check size={13} />
                        Added
                      </span>
                    ) : (
                      <Plus size={15} style={{ flexShrink: 0 }} />
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
