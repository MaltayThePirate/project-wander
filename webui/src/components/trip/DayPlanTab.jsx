"use client";

import { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Calendar, Plus } from "lucide-react";
import { apiGet } from "@/lib/api";

export default function DayPlanTab({ trip, memberId, onAddSpot }) {
  const [selectedDateIdx, setSelectedDateIdx] = useState(0);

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
            onClick={onAddSpot}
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
          {plannedSpots.map((spot, idx) => (
            <div
              key={spot.id}
              style={{
                border: "1px solid var(--color-border)",
                borderRadius: "10px",
                padding: "12px 16px",
                display: "flex",
                alignItems: "center",
                gap: "12px",
              }}
            >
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
                <div style={{ fontSize: "14px", fontWeight: 600, color: "var(--color-ink)" }}>
                  {spot.name}
                </div>
                {spot.address && (
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--color-muted)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {spot.address}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
