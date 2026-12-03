"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";

export default function DeleteButton({
  onClick,
  onDelete,
  isDeleting = false,
  title = "Delete",
  size = 15,
  style = {},
  confirmMessage = "Are you sure you want to delete this?",
}) {
  const [showConfirm, setShowConfirm] = useState(false);

  const handleConfirm = () => {
    setShowConfirm(false);
    (onClick || onDelete)?.();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setShowConfirm(true)}
        disabled={isDeleting}
        title={title}
        aria-label={title}
        style={{
          border: "none",
          background: "transparent",
          color: "var(--color-muted)",
          cursor: isDeleting ? "not-allowed" : "pointer",
          opacity: isDeleting ? 0.5 : 1,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "6px",
          borderRadius: "6px",
          transition: "color 0.15s ease, opacity 0.15s ease",
          ...style,
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = "var(--color-rust)")}
        onMouseLeave={(e) => (e.currentTarget.style.color = "var(--color-muted)")}
      >
        <Trash2 size={size} strokeWidth={2} />
      </button>

      {showConfirm && (
        <div
          onClick={() => setShowConfirm(false)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 110,
            background: "rgba(31, 46, 53, 0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#FFFFFF",
              border: "1px solid var(--color-border)",
              borderRadius: "12px",
              padding: "18px 20px",
              width: "100%",
              maxWidth: "340px",
              boxShadow: "0 16px 40px rgba(31, 46, 53, 0.18)",
              display: "flex",
              flexDirection: "column",
              gap: "14px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 500, color: "var(--color-ink)" }}>
              {confirmMessage}
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
              <button
                type="button"
                onClick={() => setShowConfirm(false)}
                style={{
                  border: "1px solid var(--color-border)",
                  background: "#FFFFFF",
                  color: "var(--color-ink)",
                  borderRadius: "8px",
                  padding: "6px 12px",
                  fontSize: "13px",
                  fontWeight: 500,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isDeleting}
                style={{
                  border: "none",
                  background: "var(--color-rust)",
                  color: "#FFFFFF",
                  borderRadius: "8px",
                  padding: "6px 12px",
                  fontSize: "13px",
                  fontWeight: 500,
                  cursor: isDeleting ? "wait" : "pointer",
                }}
              >
                {isDeleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
