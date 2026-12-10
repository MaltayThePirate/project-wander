"use client";

import { useState } from "react";
import { X } from "lucide-react";
import PlaceSearchInput from "@/components/trip/PlaceSearchInput";
import SpotPreviewModal from "@/components/trip/SpotPreviewModal";

export default function AddSpotForm({ tripId, onClose }) {
  const [previewSpot, setPreviewSpot] = useState(null);

  return (
    <>
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid #E4DDCE",
          borderRadius: "10px",
          padding: "16px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "10px",
          }}
        >
          <span
            style={{
              fontFamily: "'IBM Plex Mono', monospace",
              fontSize: "11px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "#8A8270",
            }}
          >
            Add a Spot
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              border: "none",
              background: "none",
              color: "#A99F8B",
              cursor: "pointer",
              display: "flex",
            }}
          >
            <X size={15} strokeWidth={2} />
          </button>
        </div>

        <PlaceSearchInput
          onSelectPlace={(details) => setPreviewSpot(details)}
          placeholder="Search for a place or address..."
        />
      </div>

      {previewSpot && (
        <SpotPreviewModal
          tripId={tripId}
          previewSpot={previewSpot}
          onClose={() => setPreviewSpot(null)}
          onSpotCreated={() => {
            setPreviewSpot(null);
            onClose?.();
          }}
        />
      )}
    </>
  );
}
