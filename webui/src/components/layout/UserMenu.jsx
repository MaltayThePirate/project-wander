"use client";

import { useState } from "react";
import { User, LogOut } from "lucide-react";
import Dropdown from "@/components/ui/Dropdown";

export default function UserMenu({ isLoggedIn }) {
  const [isOpen, setIsOpen] = useState(false);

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
        width: "36px",
        height: "36px",
        borderRadius: "50%",
        background: "#FFFFFF",
        border: "1px solid var(--color-border)",
        boxShadow: "0 2px 8px rgba(31,46,53,0.08)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        cursor: isLoggedIn ? "pointer" : "default",
        color: "var(--color-ink)",
        padding: 0,
      }}
    >
      <User size={18} />
    </button>
  );

  return (
    <div
      style={{
        position: "fixed",
        top: "16px",
        right: "20px",
        zIndex: 50,
      }}
    >
      {isLoggedIn ? (
        <Dropdown
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          trigger={trigger}
          align="right"
          width="160px"
        >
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
    </div>
  );
}
