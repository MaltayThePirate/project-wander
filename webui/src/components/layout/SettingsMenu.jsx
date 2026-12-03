"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { MoreVertical, Tag } from "lucide-react";
import Dropdown from "@/components/ui/Dropdown";
import EditCategoriesModal from "@/components/trip/EditCategoriesModal";

export default function SettingsMenu({ isLoggedIn }) {
  const [isOpen, setIsOpen] = useState(false);
  const [showEditCategories, setShowEditCategories] = useState(false);
  const params = useParams();
  const tripId = params?.tripId;

  if (!isLoggedIn || !tripId) {
    return null;
  }

  const trigger = (
    <button
      type="button"
      onClick={() => setIsOpen((prev) => !prev)}
      aria-label="Trip settings"
      aria-expanded={isOpen}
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
        cursor: "pointer",
        color: "var(--color-ink)",
        padding: 0,
      }}
    >
      <MoreVertical size={18} />
    </button>
  );

  return (
    <>
      <Dropdown
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        trigger={trigger}
        align="right"
        width="180px"
      >
        <button
          type="button"
          onClick={() => {
            setIsOpen(false);
            setShowEditCategories(true);
          }}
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
            color: "var(--color-ink)",
            textAlign: "left",
          }}
        >
          <Tag size={15} />
          Edit Categories
        </button>
      </Dropdown>

      {showEditCategories && (
        <EditCategoriesModal
          tripId={tripId}
          onClose={() => setShowEditCategories(false)}
        />
      )}
    </>
  );
}
