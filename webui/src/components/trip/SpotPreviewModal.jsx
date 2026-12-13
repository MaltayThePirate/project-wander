"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { apiGet, apiPost } from "@/lib/api";
import AddCategoryForm from "@/components/trip/AddCategoryForm";

const CATEGORY_COLORS = [
  "#2B6E6E",
  "#C85A32",
  "#D97706",
  "#2563EB",
  "#7C3AED",
  "#DB2777",
  "#059669",
  "#475569",
];

export function buildSpotCreatePayload(previewSpot, { categoryIds = [], note } = {}) {
  const spot = {
    name: previewSpot.name,
    address: previewSpot.address,
    latitude: previewSpot.latitude,
    longitude: previewSpot.longitude,
    source_url: previewSpot.source_url,
    source_provider: "google",
    photo_reference: previewSpot.photo_reference,
    category_ids: categoryIds,
  };
  if (note !== undefined) {
    spot.note = note;
  }
  return { spot };
}

export default function SpotPreviewModal({
  tripId,
  previewSpot,
  onClose,
  onSpotCreated,
}) {
  const [selectedCategoryIds, setSelectedCategoryIds] = useState([]);
  const [note, setNote] = useState("");
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatColor, setNewCatColor] = useState(CATEGORY_COLORS[0]);
  const [error, setError] = useState(null);

  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ["trip", tripId, "categories"],
    queryFn: () => apiGet(`/trips/${tripId}/categories`),
    enabled: Boolean(tripId),
  });

  const tripCategories = categoriesQuery.data || [];

  const createCategoryMutation = useMutation({
    mutationFn: ({ name, color }) =>
      apiPost(`/trips/${tripId}/categories`, {
        category: { name, color },
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "categories"] });
      queryClient.invalidateQueries({ queryKey: ["trip", String(tripId), "categories"] });
      if (created?.id) {
        setSelectedCategoryIds((prev) =>
          prev.includes(created.id) ? prev : [...prev, created.id]
        );
      }
      setNewCatName("");
      setNewCatColor(CATEGORY_COLORS[0]);
      setShowNewCategory(false);
    },
    onError: () => {
      setError("Failed to create category.");
    },
  });

  const saveSpotMutation = useMutation({
    mutationFn: () =>
      apiPost(
        `/trips/${tripId}/spots`,
        buildSpotCreatePayload(previewSpot, {
          categoryIds: selectedCategoryIds,
          note: note.trim(),
        })
      ),
    onSuccess: (createdSpot) => {
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] === "trip" && String(q.queryKey[1]) === String(tripId),
      });
      onSpotCreated?.(createdSpot);
      onClose();
    },
    onError: (err) => {
      setError(err?.message || "Unable to add spot. Please try again.");
    },
  });

  if (!previewSpot) return null;

  const toggleCategory = (catId) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId) ? prev.filter((id) => id !== catId) : [...prev, catId]
    );
  };

  const handleCreateCategory = (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setError(null);
    createCategoryMutation.mutate({ name: newCatName.trim(), color: newCatColor });
  };

  return (
    <div
      data-testid="spot-preview-modal"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(31, 46, 53, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "#FFFFFF",
          border: "1px solid var(--color-border)",
          borderRadius: "14px",
          width: "100%",
          maxWidth: "440px",
          padding: "20px",
          boxShadow: "0 16px 40px rgba(31, 46, 53, 0.18)",
          display: "flex",
          flexDirection: "column",
          gap: "14px",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontFamily: "var(--font-ibm-plex-mono), monospace",
              fontSize: "11px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
              color: "var(--color-muted)",
            }}
          >
            Spot Preview
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              border: "none",
              background: "none",
              color: "var(--color-muted)",
              cursor: "pointer",
              display: "flex",
              padding: "2px",
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Spot Details */}
        {previewSpot.photo_reference && (
          <div
            style={{
              width: "100%",
              height: "160px",
              borderRadius: "10px",
              overflow: "hidden",
              background: "#F5F2EB",
            }}
          >
            <img
              src={`/api/proxy/places/photo?photo_reference=${encodeURIComponent(previewSpot.photo_reference)}`}
              alt={previewSpot.name}
              style={{
                width: "100%",
                height: "100%",
                objectFit: "cover",
                display: "block",
              }}
            />
          </div>
        )}

        <div>
          <div
            style={{
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontSize: "19px",
              fontWeight: 600,
              color: "var(--color-ink)",
              marginBottom: "3px",
            }}
          >
            {previewSpot.name}
          </div>
          {previewSpot.address && (
            <div style={{ fontSize: "12.5px", color: "var(--color-muted)" }}>
              {previewSpot.address}
            </div>
          )}
        </div>

        {error && (
          <div
            style={{
              border: "1px solid var(--color-rust)",
              borderRadius: "8px",
              padding: "7px 10px",
              fontSize: "12px",
              color: "var(--color-rust)",
              background: "#FDF6F4",
            }}
          >
            {error}
          </div>
        )}

        {/* Categories */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "8px",
            }}
          >
            <span
              style={{
                fontFamily: "var(--font-ibm-plex-mono), monospace",
                fontSize: "10.5px",
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                color: "var(--color-muted)",
              }}
            >
              Categories
            </span>
            <button
              type="button"
              onClick={() => setShowNewCategory((prev) => !prev)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                border: "none",
                background: "none",
                color: "var(--color-teal, #2B6E6E)",
                fontSize: "12px",
                fontWeight: 500,
                cursor: "pointer",
                padding: 0,
              }}
            >
              <Plus size={13} />
              New Category
            </button>
          </div>

          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {tripCategories.map((catObj) => {
              const selected = selectedCategoryIds.includes(catObj.id);
              const color = catObj.color || "#2B6E6E";
              return (
                <button
                  key={catObj.id}
                  type="button"
                  onClick={() => toggleCategory(catObj.id)}
                  style={{
                    border: `1.5px solid ${color}`,
                    background: selected ? color : "#FFFFFF",
                    color: selected ? "#FFFFFF" : color,
                    borderRadius: "20px",
                    padding: "4px 11px",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    transition: "all 0.12s ease",
                  }}
                >
                  {catObj.name}
                </button>
              );
            })}
            {tripCategories.length === 0 && !showNewCategory && (
              <span style={{ fontSize: "12px", color: "var(--color-muted)" }}>
                No categories yet.
              </span>
            )}
          </div>

          {/* Inline New Category Form */}
          {showNewCategory && (
            <div
              style={{
                marginTop: "10px",
                padding: "10px",
                background: "#FAF8F4",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
              }}
            >
              <AddCategoryForm
                tripId={tripId}
                onCreated={(created) => {
                  if (created?.id) {
                    setSelectedCategoryIds((prev) =>
                      prev.includes(created.id) ? prev : [...prev, created.id]
                    );
                  }
                  setShowNewCategory(false);
                }}
              />
            </div>
          )}
        </div>

        {/* Notes */}
        <div>
          <label
            style={{
              display: "block",
              fontFamily: "var(--font-ibm-plex-mono), monospace",
              fontSize: "10.5px",
              textTransform: "uppercase",
              letterSpacing: "0.05em",
              color: "var(--color-muted)",
              marginBottom: "6px",
            }}
          >
            Notes
          </label>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Optional note — reservation details, why you added it, etc."
            rows={3}
            disabled={saveSpotMutation.isPending}
            style={{
              width: "100%",
              border: "1px solid var(--color-border)",
              borderRadius: "8px",
              padding: "9px 11px",
              fontFamily: "var(--font-inter), sans-serif",
              fontSize: "13px",
              color: "var(--color-ink)",
              boxSizing: "border-box",
              resize: "vertical",
            }}
          />
        </div>

        {/* Actions */}
        <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "2px" }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              border: "1px solid var(--color-border)",
              background: "#FFFFFF",
              color: "var(--color-ink)",
              borderRadius: "8px",
              padding: "8px 14px",
              fontSize: "13px",
              fontWeight: 500,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => saveSpotMutation.mutate()}
            disabled={saveSpotMutation.isPending}
            style={{
              border: "none",
              background: "var(--color-ink)",
              color: "#FFFFFF",
              borderRadius: "8px",
              padding: "8px 18px",
              fontSize: "13px",
              fontWeight: 500,
              cursor: saveSpotMutation.isPending ? "wait" : "pointer",
              opacity: saveSpotMutation.isPending ? 0.7 : 1,
            }}
          >
            {saveSpotMutation.isPending ? "Adding..." : "Add"}
          </button>
        </div>
      </div>
    </div>
  );
}
