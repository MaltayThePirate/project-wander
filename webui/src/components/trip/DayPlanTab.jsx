"use client";

import { useState, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Calendar, Plus, X, Check, Bed, Plane, GripVertical, ChevronUp, ChevronDown } from "lucide-react";
import { apiGet, apiPut } from "@/lib/api";
import { getDayContext } from "@/lib/dayContext";
import {
  moveSpot,
  formatShorthandDayLabel,
  moveSpotAcrossDays,
} from "@/lib/dayPlanReorder";
import { buildLayeredDaySpots } from "@/lib/memberCoordination";
import MemberIconStack from "@/components/trip/MemberIconStack";

export default function DayPlanTab({
  trip,
  spots = [],
  memberId,
  selectedDateIdx: controlledSelectedDateIdx,
  onSelectDateIdx,
  showEveryone: controlledShowEveryone,
  onToggleShowEveryone,
  allMembersDayPlans = [],
  spotMemberDaysMap = {},
}) {
  const queryClient = useQueryClient();
  const [uncontrolledDateIdx, setUncontrolledDateIdx] = useState(null);
  const isControlled = onSelectDateIdx !== undefined;
  const selectedDateIdx = isControlled ? controlledSelectedDateIdx : uncontrolledDateIdx;
  const setSelectedDateIdx = isControlled ? onSelectDateIdx : setUncontrolledDateIdx;

  const [uncontrolledShowEveryone, setUncontrolledShowEveryone] = useState(false);
  const isShowEveryoneControlled = onToggleShowEveryone !== undefined;
  const showEveryone = isShowEveryoneControlled
    ? Boolean(controlledShowEveryone)
    : uncontrolledShowEveryone;
  const toggleShowEveryone = isShowEveryoneControlled
    ? () => onToggleShowEveryone(!showEveryone)
    : () => setUncontrolledShowEveryone((v) => !v);

  const [pickerDate, setPickerDate] = useState(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);
  const [draggingSpot, setDraggingSpot] = useState(null);
  const [dragOverDate, setDragOverDate] = useState(null);
  const [dragOverTarget, setDragOverTarget] = useState(null);
  const dragRef = useRef(null);

  const rawDates = useMemo(() => {
    if (!trip?.start_date || !trip?.end_date) return [];
    const dates = [];
    const curr = new Date(trip.start_date);
    const end = new Date(trip.end_date);
    while (curr <= end) {
      dates.push(curr.toISOString().split("T")[0]);
      curr.setUTCDate(curr.getUTCDate() + 1);
    }
    return dates;
  }, [trip]);

  const dayPlansQuery = useQuery({
    queryKey: ["trip", trip?.id, "day-plans", memberId],
    queryFn: () => apiGet(`/trips/${trip.id}/day-plans/${memberId}`),
    enabled: Boolean(trip?.id && memberId),
  });

  const categoriesQuery = useQuery({
    queryKey: ["trip", trip?.id, "categories"],
    queryFn: () => apiGet(`/trips/${trip.id}/categories`),
    enabled: Boolean(trip?.id),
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

  const plansByDate = useMemo(() => {
    const mapObj = {};
    const list = dayPlansQuery.data || [];
    rawDates.forEach((d) => {
      const plan = list.find((dp) => dp.date === d);
      mapObj[d] = (plan?.spots || []).slice().sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    });
    return mapObj;
  }, [dayPlansQuery.data, rawDates]);

  const updateDayPlansMutation = useMutation({
    mutationFn: ({ nextPlansByDate, changedDates }) =>
      Promise.all(
        changedDates.map((date) =>
          apiPut(`/trips/${trip.id}/day-plans/${memberId}/${date}`, {
            spots: (nextPlansByDate[date] || []).map((s, idx) => ({ spot_id: s.id, rank: idx })),
          })
        )
      ),
    onMutate: async ({ nextPlansByDate, changedDates }) => {
      const queryKey = ["trip", trip?.id, "day-plans", memberId];
      await queryClient.cancelQueries({ queryKey });
      const previousDayPlans = queryClient.getQueryData(queryKey);
      queryClient.setQueryData(queryKey, (old) => {
        const existing = Array.isArray(old) ? [...old] : [];
        changedDates.forEach((date) => {
          const nextSpots = (nextPlansByDate[date] || []).map((s, idx) => ({
            ...s,
            rank: idx,
          }));
          const existingIdx = existing.findIndex((dp) => dp.date === date);
          if (existingIdx >= 0) {
            existing[existingIdx] = { ...existing[existingIdx], spots: nextSpots };
          } else {
            existing.push({ date, spots: nextSpots });
          }
        });
        return existing;
      });
      return { previousDayPlans, queryKey };
    },
    onError: (_err, _vars, context) => {
      if (context?.queryKey) {
        queryClient.setQueryData(context.queryKey, context.previousDayPlans);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", trip?.id, "day-plans", memberId] });
      queryClient.invalidateQueries({ queryKey: ["trip", trip?.id, "day-plan"] });
      queryClient.invalidateQueries({ queryKey: ["trip", trip?.id, "all-members-day-plans"] });
      queryClient.invalidateQueries({ queryKey: ["trip", String(trip?.id), "all-members-day-plans"] });
    },
  });

  if (rawDates.length === 0) {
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

  const safeIdx =
    selectedDateIdx !== null && selectedDateIdx >= 0 && selectedDateIdx < rawDates.length
      ? selectedDateIdx
      : null;
  const visibleDates = safeIdx === null ? rawDates : [rawDates[safeIdx]];

  const categories = categoriesQuery.data || [];
  const filteredMasterSpots = selectedCategoryId
    ? spots.filter((s) => (s.categories || []).some((c) => c.id === selectedCategoryId))
    : spots;

  const commitSingleDate = (date, nextSpots) => {
    updateDayPlansMutation.mutate({
      nextPlansByDate: { ...plansByDate, [date]: nextSpots },
      changedDates: [date],
    });
  };

  const handleAddSpotToPlan = (date, spot) => {
    const current = plansByDate[date] || [];
    if (current.some((s) => s.id === spot.id) || updateDayPlansMutation.isPending) return;
    commitSingleDate(date, [...current, spot]);
  };

  const handleRemoveSpotFromPlan = (date, spotId) => {
    if (updateDayPlansMutation.isPending) return;
    const current = plansByDate[date] || [];
    commitSingleDate(
      date,
      current.filter((s) => s.id !== spotId)
    );
  };

  const readDragPayload = (e) => {
    if (dragRef.current) return dragRef.current;
    try {
      const raw = e.dataTransfer?.getData("text/plain");
      if (raw) return JSON.parse(raw);
    } catch {
      // ignore parse errors
    }
    return null;
  };

  const clearDragState = () => {
    dragRef.current = null;
    setDraggingSpot(null);
    setDragOverDate(null);
    setDragOverTarget(null);
  };

  const handleDropOnSpot = (e, toDate, toIndex) => {
    if (showEveryone) return;
    e.preventDefault();
    e.stopPropagation();
    const payload = readDragPayload(e);
    clearDragState();
    if (!payload?.fromDate || payload?.spotId == null) return;

    const { nextPlansByDate, changedDates } = moveSpotAcrossDays(plansByDate, {
      fromDate: payload.fromDate,
      toDate,
      spotId: payload.spotId,
      toIndex,
    });
    if (changedDates.length > 0) {
      updateDayPlansMutation.mutate({ nextPlansByDate, changedDates });
    }
  };

  const handleDropOnDaySection = (e, toDate) => {
    if (showEveryone) return;
    e.preventDefault();
    const payload = readDragPayload(e);
    clearDragState();
    if (!payload?.fromDate || payload?.spotId == null) return;

    const { nextPlansByDate, changedDates } = moveSpotAcrossDays(plansByDate, {
      fromDate: payload.fromDate,
      toDate,
      spotId: payload.spotId,
    });
    if (changedDates.length > 0) {
      updateDayPlansMutation.mutate({ nextPlansByDate, changedDates });
    }
  };

  const pickerSpotIds = new Set((pickerDate ? plansByDate[pickerDate] || [] : []).map((s) => s.id));

  return (
    <div>
      {/* Lightswitch Toggle: "Show everyone" */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: "10px",
        }}
      >
        <label
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "8px",
            cursor: "pointer",
            userSelect: "none",
          }}
        >
          <button
            type="button"
            role="switch"
            aria-checked={showEveryone}
            aria-label="Show everyone"
            data-testid="show-everyone-toggle"
            onClick={toggleShowEveryone}
            style={{
              position: "relative",
              width: "36px",
              height: "20px",
              borderRadius: "999px",
              border: "none",
              background: showEveryone ? "var(--color-teal, #2B6E6E)" : "#D4CEC0",
              cursor: "pointer",
              transition: "background 150ms ease",
              padding: 0,
              flexShrink: 0,
            }}
          >
            <span
              style={{
                position: "absolute",
                top: "2px",
                left: showEveryone ? "18px" : "2px",
                width: "16px",
                height: "16px",
                borderRadius: "999px",
                background: "#FFFFFF",
                boxShadow: "0 1px 3px rgba(0,0,0,0.25)",
                transition: "left 150ms ease",
              }}
            />
          </button>
          <span style={{ fontSize: "12.5px", fontWeight: 600, color: "var(--color-ink)" }}>
            Show everyone
          </span>
        </label>

        <span
          data-testid="plans-drag-hint"
          style={{ fontSize: "11px", color: "var(--color-muted)" }}
        >
          {showEveryone ? "Drag locked" : "Drag to reorder or move days"}
        </span>
      </div>

      {/* Day Selector Pills: All + Shorthand weekday M/D */}
      <div
        data-testid="plans-day-selector"
        style={{
          display: "flex",
          gap: "6px",
          overflowX: "auto",
          paddingBottom: "8px",
          marginBottom: "12px",
        }}
      >
        <button
          type="button"
          data-testid="plans-day-pill-all"
          aria-pressed={safeIdx === null}
          onClick={() => setSelectedDateIdx(null)}
          style={{
            padding: "5px 12px",
            borderRadius: "999px",
            border:
              safeIdx === null
                ? "1.5px solid var(--color-ink)"
                : "1px solid var(--color-border)",
            background: safeIdx === null ? "var(--color-ink)" : "transparent",
            color: safeIdx === null ? "#fff" : "var(--color-ink)",
            fontSize: "12px",
            fontWeight: safeIdx === null ? 600 : 500,
            cursor: "pointer",
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          All
        </button>
        {rawDates.map((iso, idx) => {
          const isSelected = safeIdx === idx;
          return (
            <button
              key={iso}
              type="button"
              data-testid={`plans-day-pill-${iso}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedDateIdx(idx)}
              style={{
                padding: "5px 12px",
                borderRadius: "999px",
                border: isSelected
                  ? "1.5px solid var(--color-ink)"
                  : "1px solid var(--color-border)",
                background: isSelected ? "var(--color-ink)" : "transparent",
                color: isSelected ? "#fff" : "var(--color-ink)",
                fontSize: "12px",
                fontWeight: isSelected ? 600 : 500,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {formatShorthandDayLabel(iso)}
            </button>
          );
        })}
      </div>

      {/* Day Sections */}
      {dayPlansQuery.isLoading ? (
        <div
          style={{
            padding: "40px 24px",
            color: "var(--color-muted)",
            fontSize: "14px",
            textAlign: "center",
          }}
        >
          Loading day plans...
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {visibleDates.map((iso) => {
            const label = formatShorthandDayLabel(iso);
            const myDaySpots = plansByDate[iso] || [];
            const daySpotRows = buildLayeredDaySpots({
              date: iso,
              mySpots: myDaySpots,
              allMembersDayPlans,
              showEveryone,
            });
            const isSectionDropTarget = !showEveryone && dragOverDate === iso;
            const { accommodations: dayAccommodations, flights: dayFlights } = getDayContext({
              date: iso,
              accommodations: accommodationsQuery.data ?? [],
              flights: Array.isArray(flightQuery.data) ? flightQuery.data : [],
            });

            return (
              <section
                key={iso}
                data-testid={`plans-day-section-${iso}`}
                data-day-date={iso}
                onDragOver={(e) => {
                  if (showEveryone) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverDate !== iso) setDragOverDate(iso);
                }}
                onDrop={(e) => handleDropOnDaySection(e, iso)}
                style={{
                  border: isSectionDropTarget
                    ? "1.5px dashed var(--color-ink)"
                    : "1px solid var(--color-border)",
                  borderRadius: "12px",
                  padding: "12px",
                  background: isSectionDropTarget
                    ? "var(--color-surface-muted, #f8fafc)"
                    : "transparent",
                  transition: "border-color 120ms ease, background 120ms ease",
                }}
              >
                {/* Section Header */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "8px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", gap: "8px" }}>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: "14px",
                        fontWeight: 700,
                        color: "var(--color-ink)",
                      }}
                    >
                      {label}
                    </h3>
                    <span style={{ fontSize: "12px", color: "var(--color-muted)" }}>
                      ({daySpotRows.length} {daySpotRows.length === 1 ? "spot" : "spots"})
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid={`plans-add-spot-${iso}`}
                    onClick={() => setPickerDate((prev) => (prev === iso ? null : iso))}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "4px 10px",
                      borderRadius: "8px",
                      border: "none",
                      background: "var(--color-ink)",
                      color: "#fff",
                      fontSize: "12px",
                      fontWeight: 500,
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={13} />
                    Add Spot
                  </button>
                </div>

                {/* Context Strip: Accommodations & Flights */}
                {(dayAccommodations.length > 0 || dayFlights.length > 0) && (
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginBottom: "10px",
                    }}
                  >
                    {dayAccommodations.map((acc) => (
                      <span
                        key={`acc-${acc.id}`}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "5px",
                          padding: "3px 8px",
                          borderRadius: "999px",
                          border: "1px solid var(--color-border)",
                          background: "var(--color-surface, rgba(0, 0, 0, 0.03))",
                          color: "var(--color-muted)",
                          fontSize: "11px",
                          fontWeight: 500,
                        }}
                      >
                        <Bed size={12} />
                        <span>{acc.name}</span>
                      </span>
                    ))}
                    {dayFlights.map((flight) => {
                      const route =
                        flight.departure_airport && flight.arrival_airport
                          ? `${flight.departure_airport} → ${flight.arrival_airport}`
                          : null;
                      const flightLabel =
                        [flight.flight_number, route].filter(Boolean).join(" · ") || "Flight";
                      return (
                        <span
                          key={`flight-${flight.id}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 8px",
                            borderRadius: "999px",
                            border: "1px solid var(--color-border)",
                            background: "var(--color-surface, rgba(0, 0, 0, 0.03))",
                            color: "var(--color-muted)",
                            fontSize: "11px",
                            fontWeight: 500,
                          }}
                        >
                          <Plane size={12} />
                          <span>{flightLabel}</span>
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Spots List or Empty Drop Zone */}
                {daySpotRows.length === 0 ? (
                  <div
                    data-testid={`plans-day-empty-${iso}`}
                    style={{
                      border: "1px dashed var(--color-border)",
                      borderRadius: "10px",
                      padding: "18px 12px",
                      textAlign: "center",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: "6px",
                      color: "var(--color-muted)",
                      fontSize: "12px",
                    }}
                  >
                    <Calendar size={18} />
                    <div>No spots planned for {label}</div>
                  </div>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                    {daySpotRows.map(({ spot, inMyPlan }, idx) => {
                      const spotCategories = spot.categories || [];
                      const isFirst = idx === 0;
                      const isLast = idx === myDaySpots.length - 1;
                      const isDragging =
                        !showEveryone &&
                        draggingSpot?.fromDate === iso &&
                        draggingSpot?.spotId === spot.id;
                      const isDropOver =
                        !showEveryone &&
                        dragOverTarget?.date === iso &&
                        dragOverTarget?.index === idx;
                      const memberDays = spotMemberDaysMap[spot.id] || [];

                      return (
                        <div
                          key={`${iso}-${spot.id}`}
                          draggable={!showEveryone}
                          data-testid={`plan-spot-${iso}-${spot.id}`}
                          data-spot-id={spot.id}
                          data-day-date={iso}
                          data-in-my-plan={inMyPlan ? "true" : "false"}
                          onDragStart={(e) => {
                            if (showEveryone) {
                              e.preventDefault();
                              return;
                            }
                            const payload = { fromDate: iso, spotId: spot.id };
                            dragRef.current = payload;
                            setDraggingSpot(payload);
                            e.dataTransfer.effectAllowed = "move";
                            e.dataTransfer.setData("text/plain", JSON.stringify(payload));
                          }}
                          onDragOver={(e) => {
                            if (showEveryone) return;
                            e.preventDefault();
                            e.stopPropagation();
                            e.dataTransfer.dropEffect = "move";
                            if (dragOverDate !== iso) setDragOverDate(iso);
                            if (
                              dragOverTarget?.date !== iso ||
                              dragOverTarget?.index !== idx
                            ) {
                              setDragOverTarget({ date: iso, index: idx });
                            }
                          }}
                          onDrop={(e) => handleDropOnSpot(e, iso, idx)}
                          onDragEnd={clearDragState}
                          style={{
                            border: isDropOver
                              ? "1.5px solid var(--color-ink)"
                              : "1px solid var(--color-border)",
                            borderRadius: "10px",
                            padding: "8px 10px",
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            opacity: isDragging ? 0.45 : 1,
                            background: isDragging
                              ? "var(--color-surface-muted, #f9fafb)"
                              : "#FFFFFF",
                            transition: "opacity 120ms ease, border-color 120ms ease",
                          }}
                        >
                          {!showEveryone && (
                            <span
                              aria-hidden="true"
                              title="Drag to reorder or move to another day"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                color: "var(--color-muted)",
                                cursor: "grab",
                                flexShrink: 0,
                              }}
                            >
                              <GripVertical size={15} />
                            </span>
                          )}
                          <span
                            style={{
                              width: "22px",
                              height: "22px",
                              borderRadius: "999px",
                              background: "var(--color-ink)",
                              color: "#fff",
                              fontSize: "11px",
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
                                gap: "6px",
                                flexWrap: "wrap",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "13px",
                                  fontWeight: 600,
                                  color: "var(--color-ink)",
                                }}
                              >
                                {spot.name}
                              </span>
                              {spotCategories.map((cat) => (
                                <span
                                  key={cat.id}
                                  style={{
                                    fontSize: "10px",
                                    fontWeight: 500,
                                    padding: "1px 6px",
                                    borderRadius: "999px",
                                    background: cat.color
                                      ? `${cat.color}20`
                                      : "var(--color-surface-muted, #f3f4f6)",
                                    color: cat.color || "var(--color-ink)",
                                    border: `1px solid ${
                                      cat.color ? `${cat.color}40` : "var(--color-border)"
                                    }`,
                                  }}
                                >
                                  {cat.name}
                                </span>
                              ))}
                            </div>
                            {spot.note && (
                              <div
                                style={{
                                  fontSize: "11px",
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
                          <MemberIconStack
                            memberDays={memberDays}
                            size={20}
                            tooltipAlign="right"
                            testId={`plan-member-stack-${iso}-${spot.id}`}
                          />
                          {!showEveryone && (
                            <div
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "2px",
                                flexShrink: 0,
                              }}
                            >
                              <button
                                type="button"
                                disabled={isFirst}
                                onClick={() => commitSingleDate(iso, moveSpot(myDaySpots, idx, -1))}
                                aria-label={`Move ${spot.name} up`}
                                title="Move up"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  width: "24px",
                                  height: "24px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "transparent",
                                  color: isFirst ? "var(--color-border)" : "var(--color-muted)",
                                  cursor: isFirst ? "not-allowed" : "pointer",
                                }}
                              >
                                <ChevronUp size={14} />
                              </button>
                              <button
                                type="button"
                                disabled={isLast}
                                onClick={() => commitSingleDate(iso, moveSpot(myDaySpots, idx, 1))}
                                aria-label={`Move ${spot.name} down`}
                                title="Move down"
                                style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  width: "24px",
                                  height: "24px",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "transparent",
                                  color: isLast ? "var(--color-border)" : "var(--color-muted)",
                                  cursor: isLast ? "not-allowed" : "pointer",
                                }}
                              >
                                <ChevronDown size={14} />
                              </button>
                            </div>
                          )}
                          {inMyPlan ? (
                            <button
                              type="button"
                              onClick={() => handleRemoveSpotFromPlan(iso, spot.id)}
                              disabled={updateDayPlansMutation.isPending}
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
                              <X size={15} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              data-testid={`quick-add-spot-${iso}-${spot.id}`}
                              onClick={() => handleAddSpotToPlan(iso, spot)}
                              disabled={updateDayPlansMutation.isPending}
                              aria-label={`Add ${spot.name} to my plan`}
                              title="Add to my plan"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "24px",
                                height: "24px",
                                borderRadius: "6px",
                                border: "1px solid var(--color-teal, #2B6E6E)",
                                background: "rgba(43, 110, 110, 0.08)",
                                color: "var(--color-teal, #2B6E6E)",
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                            >
                              <Plus size={14} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Inline Spot Picker for this Day */}
                {pickerDate === iso && (
                  <div
                    data-testid={`plans-spot-picker-${iso}`}
                    style={{
                      marginTop: "12px",
                      border: "1px solid var(--color-border)",
                      borderRadius: "10px",
                      padding: "12px",
                      background: "var(--color-surface, #fff)",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginBottom: "10px",
                      }}
                    >
                      <div style={{ fontSize: "13px", fontWeight: 600, color: "var(--color-ink)" }}>
                        Add Spot to {label}
                      </div>
                      <button
                        type="button"
                        onClick={() => setPickerDate(null)}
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
                        <X size={15} />
                      </button>
                    </div>

                    {categories.length > 0 && (
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                          flexWrap: "wrap",
                          marginBottom: "10px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedCategoryId(null)}
                          style={{
                            padding: "3px 9px",
                            borderRadius: "999px",
                            border:
                              selectedCategoryId === null
                                ? "1.5px solid var(--color-ink)"
                                : "1px solid var(--color-border)",
                            background:
                              selectedCategoryId === null ? "var(--color-ink)" : "transparent",
                            color: selectedCategoryId === null ? "#fff" : "var(--color-ink)",
                            fontSize: "11px",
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
                                padding: "3px 9px",
                                borderRadius: "999px",
                                border: isSelected
                                  ? "1.5px solid var(--color-ink)"
                                  : "1px solid var(--color-border)",
                                background: isSelected ? "var(--color-ink)" : "transparent",
                                color: isSelected ? "#fff" : "var(--color-ink)",
                                fontSize: "11px",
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

                    {filteredMasterSpots.length === 0 ? (
                      <div
                        style={{
                          padding: "16px",
                          textAlign: "center",
                          fontSize: "12px",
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
                          maxHeight: "220px",
                          overflowY: "auto",
                        }}
                      >
                        {filteredMasterSpots.map((spot) => {
                          const isAlreadyAdded = pickerSpotIds.has(spot.id);
                          return (
                            <button
                              key={spot.id}
                              type="button"
                              disabled={isAlreadyAdded || updateDayPlansMutation.isPending}
                              onClick={() => handleAddSpotToPlan(iso, spot)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                gap: "8px",
                                padding: "7px 10px",
                                borderRadius: "8px",
                                border: "1px solid var(--color-border)",
                                background: isAlreadyAdded
                                  ? "var(--color-surface-muted, #f9fafb)"
                                  : "transparent",
                                color: isAlreadyAdded
                                  ? "var(--color-muted)"
                                  : "var(--color-ink)",
                                cursor: isAlreadyAdded ? "default" : "pointer",
                                textAlign: "left",
                                width: "100%",
                              }}
                            >
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <div style={{ fontSize: "12px", fontWeight: 500 }}>
                                  {spot.name}
                                </div>
                              </div>
                              {isAlreadyAdded ? (
                                <span
                                  style={{
                                    display: "inline-flex",
                                    alignItems: "center",
                                    gap: "4px",
                                    fontSize: "11px",
                                    color: "var(--color-muted)",
                                    flexShrink: 0,
                                  }}
                                >
                                  <Check size={12} />
                                  Added
                                </span>
                              ) : (
                                <Plus size={14} style={{ flexShrink: 0 }} />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
