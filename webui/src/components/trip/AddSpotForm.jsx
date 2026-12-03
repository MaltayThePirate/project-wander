"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { X } from "lucide-react";
import { apiPost } from "@/lib/api";
import SpotPreviewModal from "@/components/trip/SpotPreviewModal";

export default function AddSpotForm({ tripId, onClose }) {
  const [url, setUrl] = useState("");
  const [previewSpot, setPreviewSpot] = useState(null);
  const [error, setError] = useState(null);

  const previewMutation = useMutation({
    mutationFn: ({ sourceUrl }) =>
      apiPost(`/trips/${tripId}/spots/preview`, {
        source_url: sourceUrl,
      }),
    onSuccess: (data) => {
      setError(null);
      setPreviewSpot(data);
    },
    onError: () => {
      setError("Unable to find the spot. The link must be a Google Maps link.");
    },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!url.trim()) return;
    setError(null);
    previewMutation.mutate({ sourceUrl: url.trim() });
  };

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

        <form onSubmit={handleSubmit} style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="Paste a Google Maps link"
            disabled={previewMutation.isPending}
            style={{
              flex: 1,
              border: "1px solid #E4DDCE",
              borderRadius: "8px",
              padding: "9px 12px",
              fontFamily: "'Inter', sans-serif",
              fontSize: "13.5px",
              color: "#1F2E35",
              boxSizing: "border-box",
            }}
          />
          <button
            type="submit"
            disabled={!url.trim() || previewMutation.isPending}
            style={{
              border: "none",
              borderRadius: "8px",
              padding: "9px 16px",
              background: "#1F2E35",
              color: "#FFFFFF",
              fontFamily: "'Inter', sans-serif",
              fontSize: "13px",
              fontWeight: 500,
              cursor: !url.trim() || previewMutation.isPending ? "not-allowed" : "pointer",
              opacity: !url.trim() ? 0.5 : 1,
              whiteSpace: "nowrap",
            }}
          >
            {previewMutation.isPending ? "Loading..." : "Add"}
          </button>
        </form>

        {error && (
          <div style={{ marginTop: "8px", fontSize: "12px", color: "#B84A39" }}>
            {error}
          </div>
        )}
      </div>

      {previewSpot && (
        <SpotPreviewModal
          tripId={tripId}
          previewSpot={previewSpot}
          onClose={() => setPreviewSpot(null)}
          onSpotCreated={() => {
            setUrl("");
            setPreviewSpot(null);
            onClose();
          }}
        />
      )}
    </>
  );
}
