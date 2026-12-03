"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "@/lib/api";

export default function AddCategoryForm({ tripId, onCreated }) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#2B6E6E");
  const [error, setError] = useState(null);
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: ({ name, color }) =>
      apiPost(`/trips/${tripId}/categories`, { category: { name, color } }),
    onSuccess: (created) => {
      setName("");
      setColor("#2B6E6E");
      setError(null);
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] === "trip" && String(q.queryKey[1]) === String(tripId),
      });
      onCreated?.(created);
    },
    onError: () => setError("Failed to add category."),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setError(null);
    mutation.mutate({ name: name.trim(), color });
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <form
        onSubmit={handleSubmit}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
        }}
      >
        <label
          style={{
            width: "28px",
            height: "28px",
            borderRadius: "50%",
            overflow: "hidden",
            border: "1px solid var(--color-border)",
            background: color,
            cursor: "pointer",
            flexShrink: 0,
            display: "inline-block",
          }}
          title="Choose category color"
        >
          <input
            type="color"
            value={color}
            onChange={(e) => setColor(e.target.value)}
            aria-label="Select new category color"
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
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New category name"
          disabled={mutation.isPending}
          style={{
            flex: 1,
            border: "1px solid var(--color-border)",
            borderRadius: "8px",
            padding: "8px 10px",
            fontSize: "13px",
            color: "var(--color-ink)",
            background: "#FFFFFF",
          }}
        />
        <button
          type="submit"
          disabled={!name.trim() || mutation.isPending}
          style={{
            border: "none",
            borderRadius: "8px",
            padding: "8px 14px",
            background: "var(--color-ink)",
            color: "#FFFFFF",
            fontSize: "13px",
            fontWeight: 500,
            cursor: !name.trim() ? "not-allowed" : "pointer",
            opacity: !name.trim() ? 0.5 : 1,
          }}
        >
          {mutation.isPending ? "Adding..." : "Add"}
        </button>
      </form>
      {error && (
        <div style={{ fontSize: "12px", color: "var(--color-rust)" }}>{error}</div>
      )}
    </div>
  );
}
