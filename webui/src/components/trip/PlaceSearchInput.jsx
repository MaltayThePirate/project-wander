"use client";

import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { apiGet } from "@/lib/api";

export function isMapsUrl(value) {
  if (!value || typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  try {
    const url = new URL(trimmed);
    const host = url.hostname.toLowerCase();
    return (
      host === "maps.app.goo.gl" ||
      host === "goo.gl" ||
      host === "maps.google.com" ||
      host === "maps.apple.com" ||
      (/^(www\.)?google\.[a-z.]+$/.test(host) && url.pathname.startsWith("/maps"))
    );
  } catch {
    return false;
  }
}

export default function PlaceSearchInput({
  onSelectPlace,
  onPasteMapsUrl,
  placeholder = "Search for a place or address...",
  biasLat = null,
  biasLng = null,
  biasRadius = null,
  disabled = false,
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [error, setError] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || (onPasteMapsUrl && isMapsUrl(trimmed))) {
      setResults([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setIsSearching(true);
      setError(null);
      try {
        const params = new URLSearchParams({ q: trimmed });
        if (biasLat != null && biasLng != null) {
          params.set("lat", String(biasLat));
          params.set("lng", String(biasLng));
          if (biasRadius != null) {
            params.set("radius", String(biasRadius));
          }
        }
        const data = await apiGet(`/places/search?${params.toString()}`);
        if (!cancelled) {
          setResults(Array.isArray(data) ? data : []);
          setIsOpen(true);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.message || "Failed to search places");
          setResults([]);
        }
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 200);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, biasLat, biasLng]);

  const handleSelect = async (item) => {
    setIsOpen(false);
    setIsSelecting(true);
    setError(null);
    try {
      const details = await apiGet(`/places/${encodeURIComponent(item.place_id)}`);
      setQuery("");
      setResults([]);
      onSelectPlace?.(details);
    } catch (err) {
      setError(err.message || "Unable to load place details");
    } finally {
      setIsSelecting(false);
    }
  };

  return (
    <div ref={containerRef} style={{ position: "relative", flex: 1 }}>
      <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
        <Search
          size={14}
          strokeWidth={2}
          style={{
            position: "absolute",
            left: "11px",
            color: "#8A8270",
            pointerEvents: "none",
          }}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onPaste={(e) => {
            if (!onPasteMapsUrl) return;
            const pasted = e.clipboardData?.getData("text")?.trim();
            if (pasted && isMapsUrl(pasted)) {
              e.preventDefault();
              setQuery("");
              setResults([]);
              setIsOpen(false);
              setError(null);
              onPasteMapsUrl(pasted);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && onPasteMapsUrl) {
              const trimmed = query.trim();
              if (isMapsUrl(trimmed)) {
                e.preventDefault();
                setQuery("");
                setResults([]);
                setIsOpen(false);
                setError(null);
                onPasteMapsUrl(trimmed);
              }
            }
          }}
          onFocus={() => {
            if (results.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          disabled={disabled || isSelecting}
          aria-label={placeholder}
          style={{
            width: "100%",
            border: "1px solid #E4DDCE",
            borderRadius: "8px",
            padding: "9px 12px 9px 32px",
            fontFamily: "'Inter', sans-serif",
            fontSize: "13.5px",
            color: "#1F2E35",
            background: "#FFFFFF",
            boxSizing: "border-box",
          }}
        />
      </div>

      {isOpen && (
        <div
          role="listbox"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            right: 0,
            background: "#FFFFFF",
            border: "1px solid #E4DDCE",
            borderRadius: "8px",
            boxShadow: "0 8px 24px rgba(31, 46, 53, 0.12)",
            zIndex: 50,
            maxHeight: "260px",
            overflowY: "auto",
          }}
        >
          {isSearching && (
            <div style={{ padding: "10px 12px", fontSize: "12.5px", color: "#8A8270" }}>
              Searching...
            </div>
          )}
          {!isSearching && results.length === 0 && (
            <div style={{ padding: "10px 12px", fontSize: "12.5px", color: "#8A8270" }}>
              No places found
            </div>
          )}
          {!isSearching &&
            results.map((item) => (
              <button
                key={item.place_id}
                type="button"
                role="option"
                onClick={() => handleSelect(item)}
                style={{
                  display: "block",
                  width: "100%",
                  textAlign: "left",
                  border: "none",
                  borderBottom: "1px solid #F3EFE6",
                  background: "transparent",
                  padding: "10px 12px",
                  cursor: "pointer",
                  fontFamily: "'Inter', sans-serif",
                }}
              >
                <div style={{ fontSize: "13.5px", fontWeight: 500, color: "#1F2E35" }}>
                  {item.name}
                </div>
                {item.address && (
                  <div style={{ fontSize: "12px", color: "#8A8270", marginTop: "2px" }}>
                    {item.address}
                  </div>
                )}
              </button>
            ))}
        </div>
      )}

      {error && (
        <div style={{ marginTop: "6px", fontSize: "12px", color: "#B84A39" }}>
          {error}
        </div>
      )}
    </div>
  );
}
