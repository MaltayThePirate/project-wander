"use client";

import { useState, useEffect } from "react";

export default function InviteModal({ trip, onClose }) {
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadInvite() {
      try {
        const res = await fetch(`/api/proxy/trips/${trip.id}/invite`);
        if (res.ok) {
          const data = await res.json();
          if (active) setToken(data.token);
        } else if (res.status !== 404) {
          if (active) setError("Could not load invite link.");
        }
      } catch {
        if (active) setError("Could not load invite link.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInvite();
    return () => {
      active = false;
    };
  }, [trip.id]);

  const inviteUrl =
    token && typeof window !== "undefined"
      ? `${window.location.origin}/invites/trips/${token}`
      : "";

  const handleCreateOrRegenerate = async () => {
    setWorking(true);
    setError("");
    setCopied(false);
    try {
      const res = await fetch(`/api/proxy/trips/${trip.id}/invite`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (!res.ok) {
        throw new Error("Failed to generate invite link");
      }
      const data = await res.json();
      setToken(data.token);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setWorking(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Failed to copy to clipboard");
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(44, 36, 26, 0.45)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 1000,
        padding: "16px",
      }}
      onClick={onClose}
    >
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "14px",
          border: "1px solid var(--color-border)",
          padding: "24px",
          width: "100%",
          maxWidth: "460px",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.12)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "12px",
          }}
        >
          <h2
            style={{
              fontFamily: "var(--font-fraunces), serif",
              fontSize: "22px",
              fontWeight: 600,
              color: "var(--color-ink)",
              margin: 0,
            }}
          >
            Invite to {trip.name}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            style={{
              background: "transparent",
              border: "none",
              fontSize: "20px",
              cursor: "pointer",
              color: "var(--color-ink-muted)",
              padding: "4px 8px",
            }}
          >
            ×
          </button>
        </div>

        <p
          style={{
            fontSize: "14px",
            color: "var(--color-ink-muted)",
            marginTop: 0,
            marginBottom: "18px",
            lineHeight: 1.5,
          }}
        >
          Anyone with this link can join the trip after signing in. Regenerating
          your link will invalidate your previous one.
        </p>

        {error && (
          <div
            style={{
              background: "#FDF2F0",
              color: "#B8462F",
              padding: "10px 12px",
              borderRadius: "8px",
              fontSize: "13px",
              marginBottom: "14px",
            }}
          >
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ fontSize: "14px", color: "var(--color-ink-muted)" }}>
            Loading...
          </div>
        ) : token ? (
          <div>
            <div
              style={{
                display: "flex",
                gap: "8px",
                marginBottom: "14px",
              }}
            >
              <input
                type="text"
                readOnly
                value={inviteUrl}
                onClick={(e) => e.target.select()}
                style={{
                  flex: 1,
                  padding: "9px 12px",
                  borderRadius: "8px",
                  border: "1px solid var(--color-border)",
                  background: "#FAF7F1",
                  fontSize: "13px",
                  color: "var(--color-ink)",
                }}
              />
              <button
                type="button"
                onClick={handleCopy}
                style={{
                  padding: "9px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "var(--color-ink)",
                  color: "#FFFFFF",
                  fontSize: "13px",
                  fontWeight: 500,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {copied ? "Copied!" : "Copy link"}
              </button>
            </div>
            <button
              type="button"
              onClick={handleCreateOrRegenerate}
              disabled={working}
              style={{
                background: "transparent",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                padding: "7px 12px",
                fontSize: "13px",
                color: "var(--color-ink-muted)",
                cursor: working ? "not-allowed" : "pointer",
              }}
            >
              {working ? "Regenerating..." : "Regenerate link"}
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleCreateOrRegenerate}
            disabled={working}
            style={{
              width: "100%",
              padding: "10px 16px",
              borderRadius: "8px",
              border: "none",
              background: "var(--color-ink)",
              color: "#FFFFFF",
              fontSize: "14px",
              fontWeight: 500,
              cursor: working ? "not-allowed" : "pointer",
            }}
          >
            {working ? "Creating..." : "Create invite link"}
          </button>
        )}
      </div>
    </div>
  );
}
