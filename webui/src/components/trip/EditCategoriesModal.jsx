"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2, X } from "lucide-react";
import { apiDelete, apiGet, apiPatch } from "@/lib/api";
import AddCategoryForm from "@/components/trip/AddCategoryForm";

export default function EditCategoriesModal({ tripId, onClose }) {
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [error, setError] = useState(null);

  const queryClient = useQueryClient();

  const categoriesQuery = useQuery({
    queryKey: ["trip", tripId, "categories"],
    queryFn: () => apiGet(`/trips/${tripId}/categories`),
    enabled: Boolean(tripId),
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({
      predicate: (q) => q.queryKey[0] === "trip" && String(q.queryKey[1]) === String(tripId),
    });
  };

  const updateColorMutation = useMutation({
    mutationFn: ({ id, color }) =>
      apiPatch(`/trips/${tripId}/categories/${id}`, { category: { color } }),
    onSuccess: invalidateAll,
    onError: () => setError("Failed to update category color."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => apiDelete(`/trips/${tripId}/categories/${id}`),
    onSuccess: () => {
      setConfirmDeleteId(null);
      invalidateAll();
    },
    onError: () => setError("Failed to remove category."),
  });

  const categories = categoriesQuery.data || [];

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        background: "rgba(31, 46, 53, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
        fontFamily: "var(--font-inter), sans-serif",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Manage Categories"
        data-testid="manage-categories-modal"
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
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2
            style={{
              margin: 0,
              fontFamily: "var(--font-fraunces), Georgia, serif",
              fontSize: "19px",
              fontWeight: 600,
              color: "var(--color-ink)",
            }}
          >
            Edit Categories
          </h2>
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

        {/* Existing categories */}
        <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "280px", overflowY: "auto" }}>
          {categories.length === 0 && (
            <div style={{ fontSize: "13px", color: "var(--color-muted)" }}>
              No categories yet. Add one below.
            </div>
          )}
          {categories.map((cat) => {
            const isConfirming = confirmDeleteId === cat.id;
            return (
              <div
                key={cat.id}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "8px",
                  padding: "8px 10px",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                  background: "#FAF8F4",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "10px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13.5px",
                      fontWeight: 500,
                      color: "var(--color-ink)",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {cat.name}
                  </span>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexShrink: 0 }}>
                    <label
                      style={{
                        width: "22px",
                        height: "22px",
                        borderRadius: "50%",
                        overflow: "hidden",
                        border: "1px solid var(--color-border)",
                        background: cat.color || "#2B6E6E",
                        cursor: "pointer",
                        display: "inline-block",
                      }}
                      title={`Change color for ${cat.name}`}
                    >
                      <input
                        type="color"
                        value={cat.color || "#2B6E6E"}
                        onChange={(e) =>
                          updateColorMutation.mutate({ id: cat.id, color: e.target.value })
                        }
                        aria-label={`Change color for ${cat.name}`}
                        style={{
                          opacity: 0,
                          width: "100%",
                          height: "100%",
                          cursor: "pointer",
                          border: "none",
                          padding: 0,
                          margin: 0,
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(isConfirming ? null : cat.id)}
                      aria-label={`Remove ${cat.name}`}
                      style={{
                        border: "none",
                        background: "none",
                        color: isConfirming ? "var(--color-rust)" : "var(--color-muted)",
                        cursor: "pointer",
                        display: "flex",
                        padding: "4px",
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                {isConfirming && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      paddingTop: "6px",
                      borderTop: "1px solid var(--color-border)",
                      fontSize: "12px",
                      color: "var(--color-ink)",
                    }}
                  >
                    <span>Are you sure you want to delete this?</span>
                    <div style={{ display: "flex", gap: "6px", flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        style={{
                          border: "1px solid var(--color-border)",
                          background: "#FFFFFF",
                          color: "var(--color-ink)",
                          borderRadius: "6px",
                          padding: "4px 9px",
                          fontSize: "11.5px",
                          fontWeight: 500,
                          cursor: "pointer",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteMutation.mutate(cat.id)}
                        disabled={deleteMutation.isPending}
                        style={{
                          border: "none",
                          background: "var(--color-rust)",
                          color: "#FFFFFF",
                          borderRadius: "6px",
                          padding: "4px 9px",
                          fontSize: "11.5px",
                          fontWeight: 500,
                          cursor: deleteMutation.isPending ? "wait" : "pointer",
                        }}
                      >
                        {deleteMutation.isPending ? "Deleting..." : "Delete"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Add new category */}
        <div style={{ borderTop: "1px solid var(--color-border)", paddingTop: "12px" }}>
          <AddCategoryForm tripId={tripId} />
        </div>
      </div>
    </div>
  );
}
