"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { User, LogOut, Plus } from "lucide-react";
import Dropdown from "@/components/ui/Dropdown";
import InviteModal from "@/components/trip/InviteModal";
import { apiGet } from "@/lib/api";

export default function UserMenu({ isLoggedIn }) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredMemberId, setHoveredMemberId] = useState(null);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const params = useParams();
  const tripId = params?.tripId;

  const meQuery = useQuery({
    queryKey: ["users", "me"],
    queryFn: () => apiGet("/users/me"),
    enabled: Boolean(isLoggedIn),
  });

  const tripQuery = useQuery({
    queryKey: ["trip", tripId],
    queryFn: () => apiGet(`/trips/${tripId}`),
    enabled: Boolean(isLoggedIn && tripId),
  });

  const currentUser = meQuery.data;
  const tripMembers = tripQuery.data?.members || [];
  const otherMembers = currentUser
    ? tripMembers.filter((m) => String(m.id) !== String(currentUser.id))
    : [];

  const handleLogout = async () => {
    setIsOpen(false);
    try {
      await fetch("/api/proxy/users/sign_out", { method: "DELETE" });
    } catch {
      // Ignore network errors on sign out
    }
    document.cookie = "auth_token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT";
    window.location.href = "/login";
  };

  const userInitial = (currentUser?.name || currentUser?.email || "U").charAt(0).toUpperCase();

  const trigger = (
    <button
      type="button"
      onClick={() => {
        if (isLoggedIn) {
          setIsOpen((prev) => !prev);
        }
      }}
      aria-label="User menu"
      aria-expanded={isLoggedIn ? isOpen : undefined}
      style={{
        width: "28px",
        height: "28px",
        borderRadius: "50%",
        background: isLoggedIn ? "var(--color-ink)" : "#FFFFFF",
        border: isLoggedIn ? "none" : "1px solid var(--color-border)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: isLoggedIn ? "pointer" : "default",
        color: isLoggedIn ? "#FFFFFF" : "var(--color-ink)",
        padding: 0,
        overflow: "hidden",
        fontSize: "12.5px",
        fontWeight: 500,
      }}
    >
      {isLoggedIn ? (
        currentUser?.avatar_url ? (
          <img
            src={currentUser.avatar_url}
            alt={currentUser.name || "Profile"}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : (
          userInitial
        )
      ) : (
        <User size={18} />
      )}
    </button>
  );

  return (
    <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
      {/* Invite (+) button to the left of trip members */}
      {isLoggedIn && tripId && (
        <button
          type="button"
          onClick={() => setShowInviteModal(true)}
          title="Invite to trip"
          aria-label="Invite to trip"
          style={{
            width: "22px",
            height: "22px",
            borderRadius: "50%",
            border: "1px dashed var(--color-border)",
            background: "#FFFFFF",
            color: "var(--color-ink)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            padding: 0,
          }}
        >
          <Plus size={12} />
        </button>
      )}

      {/* Other trip members expanding to the left */}
      {isLoggedIn && otherMembers.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
          {otherMembers.map((m) => {
            const isHovered = hoveredMemberId === m.id;
            const initial = (m.name || m.email || "?").charAt(0).toUpperCase();
            return (
              <div
                key={m.id}
                style={{ position: "relative", display: "inline-flex" }}
                onMouseEnter={() => setHoveredMemberId(m.id)}
                onMouseLeave={() => setHoveredMemberId(null)}
              >
                <span
                  style={{
                    width: "22px",
                    height: "22px",
                    borderRadius: "50%",
                    background: "#999",
                    color: "#FFFFFF",
                    fontSize: "11px",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    cursor: "default",
                  }}
                >
                  {m.avatar_url ? (
                    <img
                      src={m.avatar_url}
                      alt={m.name || "Member"}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    initial
                  )}
                </span>
                {isHovered && (
                  <div
                    role="tooltip"
                    style={{
                      position: "absolute",
                      top: "calc(100% + 6px)",
                      right: 0,
                      zIndex: 60,
                      background: "#FFFFFF",
                      border: "1px solid var(--color-border)",
                      borderRadius: "8px",
                      padding: "6px 10px",
                      boxShadow: "0 4px 12px rgba(0, 0, 0, 0.1)",
                      whiteSpace: "nowrap",
                      pointerEvents: "none",
                    }}
                  >
                    <div style={{ fontSize: "12px", fontWeight: 600, color: "var(--color-ink)" }}>
                      {m.name || "Trip Member"}
                    </div>
                    {m.email && (
                      <div style={{ fontSize: "11px", color: "var(--color-muted)" }}>
                        {m.email}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {isLoggedIn ? (
        <Dropdown
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          trigger={trigger}
          align="right"
          width="220px"
        >
          <div style={{ padding: "8px 10px", borderBottom: "1px solid var(--color-border)", marginBottom: "4px" }}>
            <div
              style={{
                fontFamily: "var(--font-inter), sans-serif",
                fontSize: "13.5px",
                fontWeight: 600,
                color: "var(--color-ink)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {currentUser?.name || "User"}
            </div>
            {currentUser?.email && (
              <div
                style={{
                  fontFamily: "var(--font-inter), sans-serif",
                  fontSize: "12px",
                  color: "var(--color-muted)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  marginTop: "2px",
                }}
              >
                {currentUser.email}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            style={{
              width: "100%",
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "8px 10px",
              border: "none",
              background: "transparent",
              borderRadius: "6px",
              cursor: "pointer",
              fontFamily: "var(--font-inter), sans-serif",
              fontSize: "13.5px",
              fontWeight: 500,
              color: "var(--color-rust)",
              textAlign: "left",
            }}
          >
            <LogOut size={15} />
            Log out
          </button>
        </Dropdown>
      ) : (
        trigger
      )}
      {showInviteModal && tripQuery.data && (
        <InviteModal
          trip={tripQuery.data}
          onClose={() => setShowInviteModal(false)}
        />
      )}
    </div>
  );
}
