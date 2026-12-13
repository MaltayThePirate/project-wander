"use client";

import { useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AlertCircle, Plus } from "lucide-react";
import { apiGet, apiDelete } from "@/lib/api";
import { buildNightCoverage } from "@/lib/stayCoverage";
import DeleteButton from "@/components/ui/DeleteButton";

export default function AccommodationSummary({
  trip,
  focusedAccommodationId = null,
  onFocusAccommodation,
  onAddAccommodation,
  onFillNight,
  onEdit,
}) {
  const queryClient = useQueryClient();

  const accommodationsQuery = useQuery({
    queryKey: ["trip", trip.id, "accommodations"],
    queryFn: () => apiGet(`/trips/${trip.id}/accommodations`),
  });

  const deleteMutation = useMutation({
    mutationFn: (accId) => apiDelete(`/trips/${trip.id}/accommodations/${accId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", trip.id, "accommodations"] });
    },
  });

  const accommodations = accommodationsQuery.data || [];

  const nights = useMemo(
    () =>
      buildNightCoverage({
        startDate: trip.start_date,
        endDate: trip.end_date,
        accommodations,
      }),
    [trip.start_date, trip.end_date, accommodations]
  );

  const coveredCount = useMemo(
    () => nights.filter((n) => n.isCovered).length,
    [nights]
  );

  if (accommodationsQuery.isLoading) {
    return (
      <div style={{ color: "var(--color-muted)", fontSize: "13px" }}>
        Loading stays…
      </div>
    );
  }

  return (
    <div
      data-testid="stays-panel"
      style={{ fontFamily: "var(--font-inter), sans-serif" }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "10px",
          gap: "8px",
        }}
      >
        <div>
          <div className="eyebrow-label" style={{ marginBottom: "2px" }}>
            Night-by-Night Coverage
          </div>
          {nights.length > 0 && (
            <div style={{ fontSize: "11.5px", color: "var(--color-muted)" }}>
              {coveredCount} of {nights.length} {nights.length === 1 ? "night" : "nights"} covered
            </div>
          )}
        </div>

        <button
          type="button"
          data-testid="add-stay-button"
          onClick={() => onAddAccommodation && onAddAccommodation()}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "4px",
            border: "1px solid var(--color-ink)",
            borderRadius: "6px",
            padding: "5px 10px",
            background: "var(--color-ink)",
            color: "#FFFFFF",
            fontWeight: 600,
            fontSize: "12px",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <Plus size={13} />
          Add stay
        </button>
      </div>

      {nights.length === 0 ? (
        <div
          style={{
            border: "1.5px dashed var(--color-border)",
            borderRadius: "8px",
            padding: "24px 14px",
            textAlign: "center",
            color: "var(--color-muted)",
            fontSize: "13px",
            background: "#FFFFFF",
          }}
        >
          Set trip start and end dates to see night-by-night stay coverage.
        </div>
      ) : (
        <div
          data-testid="stays-timeline"
          style={{ display: "flex", flexDirection: "column", gap: "6px" }}
        >
          {nights.map((night) => (
            <div
              key={night.date}
              data-testid="stay-night-row"
              data-date={night.date}
              style={{
                display: "grid",
                gridTemplateColumns: "72px 1fr",
                alignItems: "stretch",
                gap: "8px",
              }}
            >
              <div
                data-testid="stay-night-label"
                style={{
                  fontFamily: "var(--font-ibm-plex-mono), monospace",
                  fontSize: "11px",
                  color: "var(--color-muted)",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {night.label}
              </div>

              {night.isCovered ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                  {night.stays.map((stay) => {
                    const isFocused = focusedAccommodationId === stay.id;
                    return (
                      <div
                        key={stay.id}
                        data-testid="stay-covered-card"
                        data-stay-id={stay.id}
                        data-focused={isFocused ? "true" : "false"}
                        style={{
                          textAlign: "left",
                          padding: "8px 10px",
                          borderRadius: "8px",
                          background: isFocused ? "#FFF8EB" : "#FFFFFF",
                          border: isFocused
                            ? "1.5px solid var(--color-gold, #C98A2E)"
                            : "1px solid var(--color-border)",
                          borderLeft: `4px solid ${isFocused ? "#4F46E5" : "var(--color-gold, #C98A2E)"}`,
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: "8px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onFocusAccommodation && onFocusAccommodation(stay)}
                          style={{
                            minWidth: 0,
                            flex: 1,
                            background: "none",
                            border: "none",
                            padding: 0,
                            textAlign: "left",
                            cursor: "pointer",
                          }}
                        >
                          <div
                            style={{
                              fontWeight: 600,
                              fontSize: "13px",
                              color: "var(--color-ink)",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {stay.name}
                          </div>
                          {stay.address && (
                            <div
                              style={{
                                fontSize: "11px",
                                color: "var(--color-muted)",
                                overflow: "hidden",
                                textOverflow: "ellipsis",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {stay.address}
                            </div>
                          )}
                        </button>

                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            flexShrink: 0,
                          }}
                        >
                          {onEdit && (
                            <button
                              type="button"
                              data-testid="stay-edit-button"
                              onClick={() => onEdit(stay)}
                              style={{
                                background: "none",
                                border: "none",
                                fontSize: "11.5px",
                                color: "var(--color-muted)",
                                cursor: "pointer",
                                padding: "2px 4px",
                              }}
                            >
                              Edit
                            </button>
                          )}
                          <DeleteButton
                            onDelete={() => deleteMutation.mutate(stay.id)}
                            isDeleting={deleteMutation.isPending}
                            title="Delete stay"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <button
                  type="button"
                  data-testid="stay-missing-slot"
                  data-date={night.date}
                  onClick={() =>
                    onFillNight &&
                    onFillNight({
                      startDate: night.date,
                      endDate: night.nextDate,
                    })
                  }
                  style={{
                    textAlign: "left",
                    padding: "8px 10px",
                    borderRadius: "8px",
                    background: "rgba(184, 70, 47, 0.06)",
                    border: "1.5px dashed var(--color-rust, #B8462F)",
                    color: "var(--color-rust, #B8462F)",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "12px",
                    fontWeight: 500,
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                    <AlertCircle size={13} /> No stay booked
                  </span>
                  <span
                    data-testid="stay-fill-button"
                    style={{ fontSize: "11px", textDecoration: "underline", fontWeight: 600 }}
                  >
                    + Fill
                  </span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
