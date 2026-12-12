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
  const [showAccommodationModal, setShowAccommodationModal] = useState(false);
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
        {/* Slim Trip Header */}
        <header
          style={{
            flexShrink: 0,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            padding: "9px 18px",
            background: "var(--color-parchment)",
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
        {showAccommodationModal && (
          <AccommodationModal
            trip={trip}
            onClose={() => setShowAccommodationModal(false)}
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
            onOpenAccommodationModal={() => setShowAccommodationModal(true)}
          />
        </div>
      </div>
    </div>
  );
}
