"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import MapView from "@/components/trip/MapView";
import { apiGet } from "@/lib/api";
import { formatShortDate } from "@/lib/format";

import EditTripModal from "@/components/trip/EditTripModal";
import InviteModal from "@/components/trip/InviteModal";
import SpotPreviewModal from "@/components/trip/SpotPreviewModal";
import AccommodationModal from "@/components/trip/AccommodationModal";

export default function TripHomePage() {
  const params = useParams();
  const tripId = params?.tripId;

  const [showEditTripModal, setShowEditTripModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [accommodationModalState, setAccommodationModalState] = useState(null);
  const [previewSpot, setPreviewSpot] = useState(null);

  const queryClient = useQueryClient();

  const tripQuery = useQuery({
    queryKey: ["trip", tripId],
    queryFn: () => apiGet(`/trips/${tripId}`),
  });

  const spotsQuery = useQuery({
    queryKey: ["trip", tripId, "spots"],
    queryFn: () => apiGet(`/trips/${tripId}/spots`),
  });

  if (tripQuery.isLoading || spotsQuery.isLoading) {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
        }}
      >
        <div className="spinner" />
        <div className="eyebrow-label">Charting the route…</div>
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <div style={{ padding: "28px 24px", color: "var(--color-rust)" }}>
        {tripQuery.error.message}
      </div>
    );
  }

  const trip = tripQuery.data;
  const spots = spotsQuery.data ?? [];
  const dateRangeLabel = `${formatShortDate(trip.start_date)}–${formatShortDate(trip.end_date)}`;

  return (
    <div
      style={{
        height: "100dvh",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        fontFamily: "var(--font-inter), sans-serif",
      }}
    >
      <div
        style={{
          width: "100%",
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          position: "relative",
        }}
      >
        {/* Slim Trip Header (minHeight 60px aligns with fixed top-right UserMenu/SettingsMenu at top:16px, height:28px) */}
        <header
          data-testid="trip-workspace-header"
          style={{
            flexShrink: 0,
            minHeight: "60px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            padding: "12px 140px 12px 18px",
            background: "var(--color-parchment)",
            borderBottom: "1px solid var(--color-border)",
          }}
        >
          <div
            onClick={() => setShowEditTripModal(true)}
            className="eyebrow-label"
            title="Click to edit trip name or dates"
            style={{
              cursor: "pointer",
            }}
          >
            {trip.name} · {dateRangeLabel}
          </div>
        </header>

        {previewSpot && (
          <SpotPreviewModal
            tripId={tripId}
            previewSpot={previewSpot}
            onClose={() => setPreviewSpot(null)}
            onSpotCreated={() => {
              setPreviewSpot(null);
            }}
          />
        )}

        {showEditTripModal && (
          <EditTripModal trip={trip} onClose={() => setShowEditTripModal(false)} />
        )}
        {showInviteModal && (
          <InviteModal trip={trip} onClose={() => setShowInviteModal(false)} />
        )}
        {accommodationModalState && (
          <AccommodationModal
            trip={trip}
            accommodation={accommodationModalState.accommodation || null}
            initialStartDate={accommodationModalState.initialStartDate || null}
            initialEndDate={accommodationModalState.initialEndDate || null}
            onClose={() => setAccommodationModalState(null)}
            queryClient={queryClient}
          />
        )}

        <div
          style={{
            flex: 1,
            minHeight: 0,
            width: "100%",
            display: "flex",
          }}
        >
          <MapView
            trip={trip}
            spots={spots}
            onSelectPlace={(place) => setPreviewSpot(place)}
            onOpenAccommodationModal={(opts) =>
              setAccommodationModalState(opts || { mode: "add" })
            }
          />
        </div>
      </div>
    </div>
  );
}
