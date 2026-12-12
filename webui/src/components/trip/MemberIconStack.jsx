"use client";

import { useState } from "react";
import { getMemberIconStackData } from "@/lib/memberCoordination";

/**
 * Compact overlapping member avatar stack (max 2 circles + "+N" overflow).
 * Hovering reveals the full list of who has the Spot planned and on what day.
 */
export default function MemberIconStack({
  memberDays = [],
  size = 20,
  tooltipAlign = "left",
  testId = "member-icon-stack",
}) {
  const [hovered, setHovered] = useState(false);
  const { visible, overflow, entries } = getMemberIconStackData(memberDays, 2);

  if (entries.length === 0) return null;

  return (
    <span
      data-testid={testId}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "relative",
        display: "inline-flex",
        alignItems: "center",
        cursor: "default",
        flexShrink: 0,
      }}
    >
      <span style={{ display: "inline-flex", alignItems: "center" }}>
        {visible.map((md, idx) => (
          <span
            key={`${md.memberId}-${md.date}-${idx}`}
            data-testid="member-icon-badge"
            title={`${md.name} · ${md.dayLabel}`}
            style={{
              width: `${size}px`,
              height: `${size}px`,
              borderRadius: "999px",
              background: md.color || "#2B6E6E",
              color: "#FAF7F1",
              fontSize: `${Math.max(9, size - 10)}px`,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1.5px solid #FFFFFF",
              marginLeft: idx === 0 ? 0 : "-6px",
              boxShadow: "0 1px 3px rgba(0,0,0,0.18)",
            }}
          >
            {md.initials}
          </span>
        ))}
        {overflow > 0 && (
          <span
            data-testid="member-icon-overflow"
            style={{
              height: `${size}px`,
              minWidth: `${size}px`,
              padding: "0 4px",
              borderRadius: "999px",
              background: "#1F2E35",
              color: "#FAF7F1",
              fontSize: `${Math.max(9, size - 11)}px`,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              border: "1.5px solid #FFFFFF",
              marginLeft: "-6px",
            }}
          >
            +{overflow}
          </span>
        )}
      </span>

      {hovered && (
        <div
          role="tooltip"
          data-testid="member-icon-tooltip"
          style={{
            position: "absolute",
            bottom: "calc(100% + 6px)",
            ...(tooltipAlign === "right" ? { right: 0 } : { left: 0 }),
            zIndex: 60,
            background: "#1F2E35",
            color: "#FAF7F1",
            borderRadius: "8px",
            padding: "7px 10px",
            minWidth: "150px",
            boxShadow: "0 8px 20px rgba(0,0,0,0.28)",
            fontSize: "11.5px",
            lineHeight: 1.45,
            whiteSpace: "nowrap",
            pointerEvents: "none",
          }}
        >
          {entries.map((md, i) => (
            <div
              key={`${md.memberId}-${md.date}-${i}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                <span
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "999px",
                    background: md.color || "#2B6E6E",
                    flexShrink: 0,
                  }}
                />
                <span>{md.name}</span>
              </span>
              <span style={{ opacity: 0.8, fontWeight: 600 }}>{md.dayLabel}</span>
            </div>
          ))}
        </div>
      )}
    </span>
  );
}
