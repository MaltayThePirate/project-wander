"use client";

import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { PlaneLanding, PlaneTakeoff, X } from "lucide-react";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api";
import { formatShortDate } from "@/lib/format";
import {
  sortFlightsByArrival,
  sortFlightsByDeparture,
  getMemberColor,
} from "@/lib/flightOrder";
import ClockTimePicker from "@/components/ui/ClockTimePicker";

function formatDateTime(isoStr) {
  if (!isoStr) return "—";
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return "—";
  const datePart = d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const timePart = d
    .toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })
    .toLowerCase();
  return `${datePart}, ${timePart}`;
}

function splitIsoDateTime(isoStr) {
  if (!isoStr) return { date: "", clock: "" };
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return { date: "", clock: "" };
  const pad = (n) => String(n).padStart(2, "0");
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    clock: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

function combineDateTime(dateStr, clockStr) {
  if (!dateStr) return null;
  return `${dateStr}T${clockStr || "12:00"}`;
}

function isOutsideTripWindow(isoStr, trip) {
  if (!isoStr || !trip?.start_date || !trip?.end_date) return false;
  const d = isoStr.slice(0, 10);
  return d < trip.start_date.slice(0, 10) || d > trip.end_date.slice(0, 10);
}

export default function FlightSummary({ trip }) {
  const queryClient = useQueryClient();
  const [formMode, setFormMode] = useState(null); // null | "add" | flightId
  const [hoveredId, setHoveredId] = useState(null);
  const [formState, setFormState] = useState({
    flight_number: "",
    departure_airport: "",
    arrival_airport: "",
    departure_date: "",
    departure_clock: "12:00",
    arrival_date: "",
    arrival_clock: "12:00",
  });

  const flightsQuery = useQuery({
    queryKey: ["trip", trip.id, "flights"],
    queryFn: () => apiGet(`/trips/${trip.id}/flights`),
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      if (formMode && formMode !== "add") {
        return apiPatch(`/trips/${trip.id}/flights/${formMode}`, { flight: payload });
      }
      return apiPost(`/trips/${trip.id}/flights`, { flight: payload });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", String(trip.id), "flights"] });
      queryClient.invalidateQueries({ queryKey: ["trip", trip.id, "flights"] });
      setFormMode(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (flightId) => apiDelete(`/trips/${trip.id}/flights/${flightId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", String(trip.id), "flights"] });
      queryClient.invalidateQueries({ queryKey: ["trip", trip.id, "flights"] });
    },
  });

  const allFlights = useMemo(
    () => (Array.isArray(flightsQuery.data) ? flightsQuery.data : []),
    [flightsQuery.data]
  );
  const arrivalsSorted = useMemo(() => sortFlightsByArrival(allFlights), [allFlights]);
  const departuresSorted = useMemo(() => sortFlightsByDeparture(allFlights), [allFlights]);

  if (flightsQuery.isLoading) {
    return <div style={{ color: "var(--color-muted)", fontSize: "13px" }}>Loading flights…</div>;
  }

  const openAdd = () => {
    setFormMode("add");
    setFormState({
      flight_number: "",
      departure_airport: "",
      arrival_airport: "",
      departure_date: (trip.start_date || "").slice(0, 10),
      departure_clock: "12:00",
      arrival_date: (trip.start_date || "").slice(0, 10),
      arrival_clock: "12:00",
    });
  };

  const openEdit = (flight) => {
    const dep = splitIsoDateTime(flight.departure_time);
    const arr = splitIsoDateTime(flight.arrival_time);
    setFormMode(flight.id);
    setFormState({
      flight_number: flight.flight_number || "",
      departure_airport: flight.departure_airport || "",
      arrival_airport: flight.arrival_airport || "",
      departure_date: dep.date,
      departure_clock: dep.clock || "12:00",
      arrival_date: arr.date,
      arrival_clock: arr.clock || "12:00",
    });
  };

  const handleSave = (e) => {
    e.preventDefault();
    saveMutation.mutate({
      flight_number: formState.flight_number.trim(),
      departure_airport: formState.departure_airport.trim().toUpperCase(),
      arrival_airport: formState.arrival_airport.trim().toUpperCase(),
      departure_time: combineDateTime(formState.departure_date, formState.departure_clock),
      arrival_time: combineDateTime(formState.arrival_date, formState.arrival_clock),
    });
  };

  const handleDelete = (flight) => {
    const label = flight.flight_number || `${flight.departure_airport || ""} → ${flight.arrival_airport || ""}`.trim();
    if (window.confirm(`Delete flight${label ? ` (${label})` : ""}?`)) {
      deleteMutation.mutate(flight.id);
    }
  };

  const tripWindowLabel = `${formatShortDate(trip.start_date)}–${formatShortDate(trip.end_date)}`;
  const formOutOfWindow =
    isOutsideTripWindow(formState.departure_date, trip) ||
    isOutsideTripWindow(formState.arrival_date, trip);

  return (
    <div style={{ fontFamily: "var(--font-inter), sans-serif" }}>
      {/* Header & Add flight button */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: "14px",
        }}
      >
        <span style={{ fontWeight: 600, fontSize: "14px", color: "var(--color-ink)" }}>
          Group flights
        </span>

        {formMode === null && (
          <button
            type="button"
            onClick={openAdd}
            style={{
              border: "1px solid var(--color-ink)",
              borderRadius: "8px",
              padding: "6px 12px",
              background: "var(--color-ink)",
              color: "var(--color-parchment)",
              fontWeight: 600,
              fontSize: "12.5px",
              cursor: "pointer",
            }}
          >
            + Add flight
          </button>
        )}
      </div>

      {/* Inline Add / Edit Form */}
      {formMode !== null && (
        <form
          onSubmit={handleSave}
          style={{
            border: "1px solid var(--color-ink)",
            borderRadius: "10px",
            padding: "14px 16px",
            background: "#FFFFFF",
            marginBottom: "16px",
            boxShadow: "0 2px 8px rgba(31, 46, 53, 0.06)",
          }}
        >
          <div style={{ fontSize: "12px", color: "var(--color-muted)", marginBottom: "10px" }}>
            {formMode === "add" ? "Add a flight" : "Edit flight"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "flex-end" }}>
              <div style={{ flex: 1, minWidth: "120px" }}>
                <label style={{ display: "block", fontSize: "11px", color: "var(--color-muted)", marginBottom: "4px" }}>
                  Flight number
                </label>
                <input
                  value={formState.flight_number}
                  onChange={(e) => setFormState((s) => ({ ...s, flight_number: e.target.value }))}
                  placeholder="UA 837"
                  style={{
                    width: "100%",
                    border: "1px solid var(--color-border)",
                    borderRadius: "6px",
                    padding: "7px 10px",
                    fontSize: "13px",
                  }}
                />
              </div>
              <div style={{ flex: 1, minWidth: "90px" }}>
                <label style={{ display: "block", fontSize: "11px", color: "var(--color-muted)", marginBottom: "4px" }}>
                  Departing Airport
                </label>
                <input
                  value={formState.departure_airport}
                  onChange={(e) => setFormState((s) => ({ ...s, departure_airport: e.target.value }))}
                  placeholder="SEA"
                  style={{
                    width: "100%",
                    border: "1px solid var(--color-border)",
                    borderRadius: "6px",
                    padding: "7px 10px",
                    fontSize: "13px",
                  }}
                />
              </div>
              <div style={{ flex: 1, minWidth: "90px" }}>
                <label style={{ display: "block", fontSize: "11px", color: "var(--color-muted)", marginBottom: "4px" }}>
                  Arrival Airport
                </label>
                <input
                  value={formState.arrival_airport}
                  onChange={(e) => setFormState((s) => ({ ...s, arrival_airport: e.target.value }))}
                  placeholder="HND"
                  style={{
                    width: "100%",
                    border: "1px solid var(--color-border)",
                    borderRadius: "6px",
                    padding: "7px 10px",
                    fontSize: "13px",
                  }}
                />
              </div>
            </div>

            {/* Departure & Arrival Time grouped so they wrap together cleanly */}
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
                gap: "10px",
              }}
            >
              <div>
                <label style={{ display: "block", fontSize: "11px", color: "var(--color-muted)", marginBottom: "4px" }}>
                  Departure Time
                </label>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    type="date"
                    value={formState.departure_date}
                    onChange={(e) => setFormState((s) => ({ ...s, departure_date: e.target.value }))}
                    style={{
                      flex: 1.2,
                      minWidth: 0,
                      border: "1px solid var(--color-border)",
                      borderRadius: "6px",
                      padding: "6px 8px",
                      fontSize: "13px",
                    }}
                  />
                  <div style={{ flex: 1, minWidth: "105px" }}>
                    <ClockTimePicker
                      value={formState.departure_clock}
                      onChange={(clock) => setFormState((s) => ({ ...s, departure_clock: clock }))}
                    />
                  </div>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "11px", color: "var(--color-muted)", marginBottom: "4px" }}>
                  Arrival Time
                </label>
                <div style={{ display: "flex", gap: "6px" }}>
                  <input
                    type="date"
                    value={formState.arrival_date}
                    onChange={(e) => setFormState((s) => ({ ...s, arrival_date: e.target.value }))}
                    style={{
                      flex: 1.2,
                      minWidth: 0,
                      border: "1px solid var(--color-border)",
                      borderRadius: "6px",
                      padding: "6px 8px",
                      fontSize: "13px",
                    }}
                  />
                  <div style={{ flex: 1, minWidth: "105px" }}>
                    <ClockTimePicker
                      value={formState.arrival_clock}
                      onChange={(clock) => setFormState((s) => ({ ...s, arrival_clock: clock }))}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              <button
                type="button"
                onClick={() => setFormMode(null)}
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: "6px",
                  padding: "7px 12px",
                  background: "#fff",
                  color: "var(--color-ink)",
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saveMutation.isPending}
                style={{
                  border: "1px solid var(--color-ink)",
                  borderRadius: "6px",
                  padding: "7px 14px",
                  background: "var(--color-ink)",
                  color: "var(--color-parchment)",
                  fontWeight: 600,
                  fontSize: "13px",
                  cursor: "pointer",
                }}
              >
                {saveMutation.isPending ? "Saving…" : "Save"}
              </button>
            </div>
          </div>

          {formOutOfWindow && (
            <div
              style={{
                marginTop: "10px",
                background: "rgba(201, 138, 46, 0.08)",
                border: "1px solid rgba(201, 138, 46, 0.3)",
                borderRadius: "6px",
                padding: "7px 10px",
                fontSize: "12.5px",
                color: "#8A6017",
              }}
            >
              One or more flight times fall outside your Trip Window ({tripWindowLabel}). You can still save.
            </div>
          )}
        </form>
      )}

      {allFlights.length === 0 ? (
        <div
          style={{
            border: "1px dashed var(--color-border)",
            borderRadius: "10px",
            padding: "20px 16px",
            color: "var(--color-muted)",
            fontSize: "13px",
            background: "#FFFFFF",
          }}
        >
          No flights added yet. Click <b>+ Add flight</b> to add your itinerary.
        </div>
      ) : (
        <>
          {/* Order of Arrival timeline */}
          <div data-testid="order-of-arrival-timeline" style={{ marginBottom: "20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
              <PlaneLanding size={14} color="var(--color-teal)" />
              <span className="eyebrow-label" style={{ color: "var(--color-teal)" }}>
                Order of Arrival
              </span>
            </div>

            <div
              style={{
                borderLeft: "2px solid var(--color-border)",
                marginLeft: "8px",
                paddingLeft: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {arrivalsSorted.map((flight, idx) => {
                const isHovered = hoveredId === `arr-${flight.id}`;
                const memberName = flight.user?.name || "Member";
                const dotColor = getMemberColor(flight.user_id);
                const outOfWindow =
                  isOutsideTripWindow(flight.departure_time, trip) ||
                  isOutsideTripWindow(flight.arrival_time, trip);
                const routeLabel =
                  flight.departure_airport || flight.arrival_airport
                    ? `${flight.departure_airport || "—"} → ${flight.arrival_airport || "—"}`
                    : "Route not set";

                return (
                  <div
                    key={`arr-${flight.id}`}
                    data-testid="arrival-timeline-item"
                    onMouseEnter={() => setHoveredId(`arr-${flight.id}`)}
                    onMouseLeave={() => setHoveredId(null)}
                    style={{
                      position: "relative",
                      background: "#FFFFFF",
                      border: flight.is_mine
                        ? "1.5px solid var(--color-ink)"
                        : "1px solid var(--color-border)",
                      borderRadius: "9px",
                      padding: "9px 11px",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        left: "-19px",
                        top: "14px",
                        width: "12px",
                        height: "12px",
                        borderRadius: "999px",
                        background: dotColor,
                        border: "2px solid var(--color-parchment)",
                      }}
                    />

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ fontWeight: 600, fontSize: "13px", color: "var(--color-ink)" }}>
                          {idx + 1}. {memberName}
                        </span>
                        {flight.is_mine && (
                          <span
                            style={{
                              background: "var(--color-ink)",
                              color: "var(--color-parchment)",
                              fontSize: "10px",
                              fontWeight: 600,
                              borderRadius: "4px",
                              padding: "1px 5px",
                            }}
                          >
                            You
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          fontFamily: "var(--font-ibm-plex-mono), monospace",
                          fontSize: "11px",
                          color: "var(--color-ink)",
                          fontWeight: 600,
                        }}
                      >
                        {formatDateTime(flight.arrival_time)}
                      </span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                        marginTop: "4px",
                      }}
                    >
                      <span style={{ fontSize: "11.5px", color: "var(--color-muted)" }}>
                        {flight.flight_number ? `${flight.flight_number} · ${routeLabel}` : routeLabel}
                      </span>

                      {flight.is_mine && (
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <button
                            type="button"
                            onClick={() => openEdit(flight)}
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--color-muted)",
                              fontSize: "11.5px",
                              cursor: "pointer",
                              padding: 0,
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(flight)}
                            aria-label="Delete flight"
                            title="Delete flight"
                            style={{
                              background: "none",
                              border: "none",
                              color: "var(--color-rust)",
                              cursor: "pointer",
                              padding: "2px",
                              display: "inline-flex",
                              alignItems: "center",
                              opacity: isHovered ? 1 : 0.7,
                              transition: "opacity 120ms ease",
                            }}
                          >
                            <X size={14} strokeWidth={2} />
                          </button>
                        </div>
                      )}
                    </div>

                    {outOfWindow && (
                      <div
                        style={{
                          marginTop: "6px",
                          background: "rgba(201, 138, 46, 0.08)",
                          border: "1px solid rgba(201, 138, 46, 0.3)",
                          borderRadius: "6px",
                          padding: "4px 8px",
                          fontSize: "11.5px",
                          color: "#8A6017",
                        }}
                      >
                        Outside your Trip Window ({tripWindowLabel}).
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Order of Departure timeline */}
          <div data-testid="order-of-departure-timeline">
            <div style={{ display: "flex", alignItems: "center", gap: "6px", marginBottom: "10px" }}>
              <PlaneTakeoff size={14} color="var(--color-gold)" />
              <span className="eyebrow-label" style={{ color: "var(--color-gold)" }}>
                Order of Departure
              </span>
            </div>

            <div
              style={{
                borderLeft: "2px solid var(--color-border)",
                marginLeft: "8px",
                paddingLeft: "12px",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {departuresSorted.map((flight, idx) => {
                const memberName = flight.user?.name || "Member";
                const dotColor = getMemberColor(flight.user_id);
                const routeLabel =
                  flight.departure_airport || flight.arrival_airport
                    ? `${flight.departure_airport || "—"} → ${flight.arrival_airport || "—"}`
                    : "Route not set";

                return (
                  <div
                    key={`dep-${flight.id}`}
                    data-testid="departure-timeline-item"
                    style={{
                      position: "relative",
                      background: "#FFFFFF",
                      border: flight.is_mine
                        ? "1.5px solid var(--color-ink)"
                        : "1px solid var(--color-border)",
                      borderRadius: "9px",
                      padding: "9px 11px",
                    }}
                  >
                    <span
                      style={{
                        position: "absolute",
                        left: "-19px",
                        top: "14px",
                        width: "12px",
                        height: "12px",
                        borderRadius: "999px",
                        background: dotColor,
                        border: "2px solid var(--color-parchment)",
                      }}
                    />

                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: "8px",
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span style={{ fontWeight: 600, fontSize: "13px", color: "var(--color-ink)" }}>
                          {idx + 1}. {memberName}
                        </span>
                        {flight.is_mine && (
                          <span
                            style={{
                              background: "var(--color-ink)",
                              color: "var(--color-parchment)",
                              fontSize: "10px",
                              fontWeight: 600,
                              borderRadius: "4px",
                              padding: "1px 5px",
                            }}
                          >
                            You
                          </span>
                        )}
                      </div>
                      <span
                        style={{
                          fontFamily: "var(--font-ibm-plex-mono), monospace",
                          fontSize: "11px",
                          color: "var(--color-ink)",
                          fontWeight: 600,
                        }}
                      >
                        {formatDateTime(flight.departure_time)}
                      </span>
                    </div>

                    <div style={{ fontSize: "11.5px", color: "var(--color-muted)", marginTop: "4px" }}>
                      {flight.flight_number ? `${flight.flight_number} · ${routeLabel}` : routeLabel}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
