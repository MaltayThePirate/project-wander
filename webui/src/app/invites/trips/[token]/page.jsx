"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { formatShortDate } from "@/lib/format";

export default function TripInvitePage({ params }) {
  const { token } = use(params);
  const router = useRouter();

  const [trip, setTrip] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    async function loadPreview() {
      try {
        const res = await fetch(`/api/proxy/invites/trips/${token}`);
        if (res.status === 404) {
          if (active) setNotFound(true);
          return;
        }
        if (!res.ok) {
          if (active) setError("Could not load invite details.");
          return;
        }
        const data = await res.json();
        if (active) {
          setTrip(data.trip);
          const params = new URLSearchParams(window.location.search);
          if (params.get("autoAccept") === "1") {
            setJoining(true);
            const acceptRes = await fetch(`/api/proxy/invites/trips/${token}/accept`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
            });
            if (acceptRes.ok) {
              const acceptData = await acceptRes.json();
              router.push(`/trips/${acceptData.trip_id}`);
              return;
            }
            if (active) setJoining(false);
          }
        }
      } catch {
        if (active) setError("Could not load invite details.");
      } finally {
        if (active) setLoading(false);
      }
    }
    loadPreview();
    return () => {
      active = false;
    };
  }, [token]);

  const handleJoin = async () => {
    setJoining(true);
    setError("");
    try {
      const res = await fetch(`/api/proxy/invites/trips/${token}/accept`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });

      if (res.status === 401) {
        document.cookie = `post_login_redirect=${encodeURIComponent(
          `/invites/trips/${token}?autoAccept=1`
        )}; path=/; max-age=600; SameSite=Lax`;
        router.push("/login");
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not join trip");
      }

      const data = await res.json();
      router.push(`/trips/${data.trip_id}`);
    } catch (err) {
      setError(err.message || "Something went wrong");
      setJoining(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#FAF7F1",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "24px",
      }}
    >
      <div
        style={{
          background: "#FFFFFF",
          border: "1px solid var(--color-border)",
          borderRadius: "14px",
          padding: "32px",
          width: "100%",
          maxWidth: "420px",
          textAlign: "center",
          boxShadow: "0 8px 24px rgba(0, 0, 0, 0.06)",
        }}
      >
        {loading ? (
          <p style={{ color: "var(--color-ink-muted)", margin: 0 }}>
            Loading invite...
          </p>
        ) : notFound ? (
          <>
            <h1
              style={{
                fontFamily: "var(--font-fraunces), serif",
                fontSize: "24px",
                margin: "0 0 8px",
                color: "var(--color-ink)",
              }}
            >
              Invite not found
            </h1>
            <p
              style={{
                fontSize: "14px",
                color: "var(--color-ink-muted)",
                margin: "0 0 20px",
              }}
            >
              This invite link may have been regenerated or is invalid.
            </p>
            <button
              type="button"
              onClick={() => router.push("/")}
              style={{
                padding: "10px 18px",
                borderRadius: "8px",
                border: "1px solid var(--color-border)",
                background: "#FFFFFF",
                color: "var(--color-ink)",
                fontSize: "14px",
                cursor: "pointer",
              }}
            >
              Go home
            </button>
          </>
        ) : (
          <>
            <div
              className="eyebrow-label"
              style={{ marginBottom: "8px", color: "var(--color-ink-muted)" }}
            >
              You&apos;re invited to
            </div>
            <h1
              style={{
                fontFamily: "var(--font-fraunces), serif",
                fontSize: "28px",
                fontWeight: 600,
                margin: "0 0 6px",
                color: "var(--color-ink)",
              }}
            >
              {trip?.name}
            </h1>
            {trip?.start_date && trip?.end_date && (
              <p
                style={{
                  fontSize: "14px",
                  color: "var(--color-ink-muted)",
                  margin: "0 0 24px",
                }}
              >
                {formatShortDate(trip.start_date)} – {formatShortDate(trip.end_date)}
              </p>
            )}

            {error && (
              <div
                style={{
                  background: "#FDF2F0",
                  color: "#B8462F",
                  padding: "10px 12px",
                  borderRadius: "8px",
                  fontSize: "13px",
                  marginBottom: "16px",
                }}
              >
                {error}
              </div>
            )}

            <button
              type="button"
              onClick={handleJoin}
              disabled={joining}
              style={{
                width: "100%",
                padding: "11px 18px",
                borderRadius: "8px",
                border: "none",
                background: "var(--color-ink)",
                color: "#FFFFFF",
                fontSize: "14px",
                fontWeight: 500,
                cursor: joining ? "not-allowed" : "pointer",
              }}
            >
              {joining ? "Joining..." : "Join Trip"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
