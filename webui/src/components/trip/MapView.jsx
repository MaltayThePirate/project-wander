"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Home, X, Plus, Check, MoreHorizontal, Trash2, MapPin, CalendarDays, Plane } from "lucide-react";
import { apiGet, apiPost, apiPut, apiPatch, apiDelete } from "@/lib/api";
import Dropdown from "@/components/ui/Dropdown";
import SpotPhoto from "@/components/trip/SpotPhoto";
import PlaceSearchInput from "@/components/trip/PlaceSearchInput";
import SpotPreviewModal, { buildSpotCreatePayload } from "@/components/trip/SpotPreviewModal";
import EditCategoriesModal from "@/components/trip/EditCategoriesModal";
import AccommodationSummary from "@/components/trip/AccommodationSummary";
import DayPlanTab from "@/components/trip/DayPlanTab";
import FlightSummary from "@/components/trip/FlightSummary";
import SpotCard from "@/components/trip/SpotCard";
import MemberIconStack from "@/components/trip/MemberIconStack";
import {
  DEFAULT_PANEL_WIDTH,
  clampPanelWidth,
  computeResizedWidth,
} from "@/lib/panelResize";
import { groupSpotsByCategory, groupSpotsByDay } from "@/lib/spotGrouping";
import { getSpotDayAssignment } from "@/lib/spotDayAssignment";
import {
  buildSpotMemberDays,
  getMemberIconStackData,
  isSpotEmphasizedOnMap,
} from "@/lib/memberCoordination";
import { formatShorthandDayLabel } from "@/lib/format";

const PANEL_WIDTH_STORAGE_KEY = "wander:master-spots-panel-width";

const STAMP_TILT = -1.5;

const MUTED_MAP_STYLE = [
  {
    featureType: "landscape",
    elementType: "geometry",
    stylers: [{ color: "#EFEFE9" }],
  },
  {
    featureType: "poi",
    stylers: [{ visibility: "off" }],
  },
  {
    featureType: "poi.park",
    stylers: [{ visibility: "on" }],
  },
  {
    featureType: "poi.park",
    elementType: "geometry",
    stylers: [{ color: "#D4E4D1" }],
  },
  {
    featureType: "water",
    elementType: "geometry",
    stylers: [{ color: "#C5D9E8" }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry.fill",
    stylers: [{ color: "#FFFFFF" }],
  },
  {
    featureType: "road.arterial",
    elementType: "geometry.stroke",
    stylers: [{ color: "#D0D0C8" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.fill",
    stylers: [{ color: "#FFFFFF" }],
  },
  {
    featureType: "road.highway",
    elementType: "geometry.stroke",
    stylers: [{ color: "#D0D0C8" }],
  },
  {
    featureType: "road.local",
    elementType: "geometry.fill",
    stylers: [{ color: "#FFFFFF" }],
  },
  {
    featureType: "road",
    elementType: "labels.text.fill",
    stylers: [{ color: "#3F3F3C" }],
  },
  {
    featureType: "administrative.neighborhood",
    elementType: "labels.text.fill",
    stylers: [{ color: "#4A4A46" }],
  },
  {
    featureType: "transit",
    elementType: "labels.text.fill",
    stylers: [{ color: "#4A4A46" }],
  },
  {
    featureType: "poi.business",
    stylers: [{ visibility: "off" }],
  },
];

export function StampBadge({ label, categoryColors }) {
  const color = categoryColors[label] || "#2B6E6E";
  return (
    <span
      style={{
        display: "inline-block",
        fontFamily: "var(--font-ibm-plex-mono), monospace",
        fontSize: "10px",
        fontWeight: 500,
        letterSpacing: "0.06em",
        textTransform: "uppercase",
        color,
        border: `1.5px dashed ${color}`,
        borderRadius: "4px",
        padding: "2px 6px",
        transform: `rotate(${STAMP_TILT}deg)`,
        background: `${color}0d`,
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </span>
  );
}

export default function MapView({
  trip,
  spots = [],
  onOpenDayPlan,
  onSelectPlace,
  onOpenAccommodationModal,
}) {
  const tripId = trip?.id;
  const members = trip?.members || [];
  const memberId = trip?.current_user_id || members[0]?.id || 1;
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("spots"); // "spots" | "stays" | "plans" | "flights"
  const [showManageCategories, setShowManageCategories] = useState(false);
  const [showEveryone, setShowEveryone] = useState(false);

  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const markersRef = useRef([]);
  const overlayRef = useRef(null);
  const [viewportBias, setViewportBias] = useState(() => {
    if (spots && spots.length > 0 && spots[0].latitude && spots[0].longitude) {
      return { lat: spots[0].latitude, lng: spots[0].longitude, radius: 50000 };
    }
    return { lat: 35.6762, lng: 139.6503, radius: 50000 };
  });

  const [activeCategories, setActiveCategories] = useState([]);
  const [groupBy, setGroupBy] = useState("category");
  const [hoveredSpotId, setHoveredSpotId] = useState(null);
  const [hoveredPinPos, setHoveredPinPos] = useState(null);
  const [selectedSpotId, setSelectedSpotId] = useState(null);
  const [newlyAddedSpotId, setNewlyAddedSpotId] = useState(null);
  const [activeAccommodationId, setActiveAccommodationId] = useState(null);
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);

  // Quick-peek state on date chips
  const [peekDate, setPeekDate] = useState(null);

  // Quick-add bar state
  const [quickAddUrl, setQuickAddUrl] = useState("");
  const [quickAddError, setQuickAddError] = useState(null);
  const quickAddInputRef = useRef(null);

  // Spot preview pop-up state
  const [previewSpot, setPreviewSpot] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [previewCategoryIds, setPreviewCategoryIds] = useState([]);
  const [previewError, setPreviewError] = useState(null);

  // Bottom panel inline editing states
  const [editingNote, setEditingNote] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [showCatPicker, setShowCatPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Resizable Master Spots side panel width
  const [panelWidth, setPanelWidth] = useState(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY);
      if (saved !== null) {
        return clampPanelWidth(Number(saved));
      }
    }
    return DEFAULT_PANEL_WIDTH;
  });

  const handleResizeMouseDown = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = panelWidth;
    const getWidth = (clientX) =>
      computeResizedWidth({ startX, startWidth, currentX: clientX });

    const onMouseMove = (moveEvent) => {
      setPanelWidth(getWidth(moveEvent.clientX));
    };

    const onMouseUp = (upEvent) => {
      const finalWidth = getWidth(upEvent.clientX);
      setPanelWidth(finalWidth);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(finalWidth));
      }
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const categoriesQuery = useQuery({
    queryKey: ["trip", tripId, "categories"],
    queryFn: () => apiGet(`/trips/${tripId}/categories`),
    enabled: !!tripId,
  });
  const tripCategories = categoriesQuery.data || [];

  const categoryColors = useMemo(() => {
    const mapObj = {};
    tripCategories.forEach((cat) => {
      mapObj[cat.name] = cat.color || "#2B6E6E";
    });
    return mapObj;
  }, [tripCategories]);

  const allCategories = useMemo(() => tripCategories.map((cat) => cat.name), [tripCategories]);

  const tripDatesInfo = useMemo(() => {
    if (!trip?.start_date || !trip?.end_date) return null;
    const rawDates = [];
    const formattedDates = [];
    const curr = new Date(trip.start_date);
    const end = new Date(trip.end_date);
    while (curr <= end) {
      const iso = curr.toISOString().split("T")[0];
      rawDates.push(iso);
      const formatted = curr.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      formattedDates.push(formatted);
      curr.setUTCDate(curr.getUTCDate() + 1);
    }
    return { rawDates, formattedDates };
  }, [trip]);

  if (!tripDatesInfo) {
    return (
      <div
        style={{
          padding: "40px 24px",
          color: "var(--color-rust)",
          fontFamily: "var(--font-inter), sans-serif",
          fontSize: "14px",
          textAlign: "center",
        }}
      >
        Unexpected error: Trip start and end dates are required.
      </div>
    );
  }

  const { rawDates, formattedDates } = tripDatesInfo;
  const [selectedDateIdx, setSelectedDateIdx] = useState(null);
  const selectedRawDate = rawDates[selectedDateIdx ?? 0] || rawDates[0];
  const selectedFormattedDate = formattedDates[selectedDateIdx ?? 0] || formattedDates[0];

  useEffect(() => {
    if (selectedDateIdx !== null && selectedDateIdx >= rawDates.length) {
      setSelectedDateIdx(null);
    }
  }, [rawDates.length, selectedDateIdx]);

  const accommodationsQuery = useQuery({
    queryKey: ["trip", tripId, "accommodations"],
    queryFn: () => apiGet(`/trips/${tripId}/accommodations`),
    enabled: !!tripId,
  });
  const accommodations = accommodationsQuery.data || trip?.accommodations || [];

  // Fetch day plans for current member
  const dayPlansQuery = useQuery({
    queryKey: ["trip", tripId, "day-plans", memberId],
    queryFn: () => apiGet(`/trips/${tripId}/day-plans/${memberId}`),
    enabled: !!tripId && !!memberId,
  });
  const dayPlansData = dayPlansQuery.data || [];

  // Fetch day plans for all trip members (for cross-member coordination)
  const memberIdsKey = members.map((m) => m.id).join(",");
  const allMembersDayPlansQuery = useQuery({
    queryKey: ["trip", tripId, "all-members-day-plans", memberIdsKey],
    queryFn: async () => {
      const results = await Promise.all(
        members.map(async (m) => ({
          member: m,
          dayPlans: (await apiGet(`/trips/${tripId}/day-plans/${m.id}`)) || [],
        }))
      );
      return results;
    },
    enabled: !!tripId && members.length > 0,
  });
  const allMembersDayPlans = allMembersDayPlansQuery.data || [];

  const spotMemberDaysMap = useMemo(
    () => buildSpotMemberDays(allMembersDayPlans, rawDates),
    [allMembersDayPlans, rawDates]
  );

  // Map date -> my day plan spots
  const myPlanByDate = useMemo(() => {
    const mapObj = {};
    rawDates.forEach((d) => {
      const plan = (dayPlansData || []).find((dp) => dp.date === d);
      mapObj[d] = (plan?.spots || []).slice().sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
    });
    return mapObj;
  }, [dayPlansData, rawDates]);

  const formattedSpots = useMemo(() => {
    return spots.map((s) => {
      const categories = s.categories && s.categories.length > 0 ? s.categories.map((c) => c.name) : [];
      return {
        ...s,
        categories,
      };
    });
  }, [spots]);

  const formattedAccommodations = useMemo(() => {
    return accommodations.map((a) => {
      const dRange = [];
      if (a.start_date && a.end_date) {
        const curr = new Date(a.start_date);
        const end = new Date(a.end_date);
        while (curr <= end) {
          dRange.push(curr.toISOString().split("T")[0]);
          curr.setUTCDate(curr.getUTCDate() + 1);
        }
      }
      return {
        ...a,
        dateRange: dRange.length > 0 ? dRange : rawDates,
      };
    });
  }, [accommodations, rawDates]);

  const toggleCategory = (cat) => {
    setActiveCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const visibleSpots = useMemo(() => {
    const daySpotIds =
      selectedDateIdx !== null && rawDates[selectedDateIdx]
        ? new Set((myPlanByDate[rawDates[selectedDateIdx]] || []).map((s) => s.id))
        : null;
    return formattedSpots.filter(
      (s) =>
        (activeCategories.length === 0 ||
          s.categories.some((c) => activeCategories.includes(c))) &&
        (daySpotIds === null || daySpotIds.has(s.id))
    );
  }, [formattedSpots, activeCategories, selectedDateIdx, rawDates, myPlanByDate]);

  const relevantAccommodations = useMemo(
    () => formattedAccommodations.filter((a) => a.dateRange.includes(selectedRawDate)),
    [formattedAccommodations, selectedRawDate]
  );
  const hasOverlap = relevantAccommodations.length > 1;
  const effectiveActiveId = hasOverlap
    ? activeAccommodationId && relevantAccommodations.some((a) => a.id === activeAccommodationId)
      ? activeAccommodationId
      : relevantAccommodations[0]?.id
    : relevantAccommodations[0]?.id ?? null;

  const mapAccommodations = useMemo(
    () => (activeTab === "stays" ? formattedAccommodations : relevantAccommodations),
    [activeTab, formattedAccommodations, relevantAccommodations]
  );

  const focusedAccommodationId =
    activeTab === "stays"
      ? activeAccommodationId && formattedAccommodations.some((a) => a.id === activeAccommodationId)
        ? activeAccommodationId
        : formattedAccommodations[0]?.id ?? null
      : effectiveActiveId;

  const handleFocusAccommodation = (acc) => {
    if (!acc) return;
    setActiveAccommodationId(acc.id);
    if (map && acc.latitude && acc.longitude) {
      map.panTo({ lat: Number(acc.latitude), lng: Number(acc.longitude) });
    }
  };

  const selectedSpot = selectedSpotId ? formattedSpots.find((s) => s.id === selectedSpotId) : null;
  const hoveredSpot = hoveredSpotId ? formattedSpots.find((s) => s.id === hoveredSpotId) : null;

  // Reset inline edit states when selected spot changes
  useEffect(() => {
    setEditingNote(false);
    setNoteDraft(selectedSpot?.note || "");
    setShowCatPicker(false);
    setShowMoreMenu(false);
  }, [selectedSpotId, selectedSpot?.note]);

  // Helper: planning status for a spot on the selected day
  const getSpotPlanStatus = (spotId) => {
    const onSelectedDay = (myPlanByDate[selectedRawDate] || []).some((s) => s.id === spotId);
    if (onSelectedDay) return "on-day";
    const otherDates = rawDates.filter(
      (d) => d !== selectedRawDate && (myPlanByDate[d] || []).some((s) => s.id === spotId)
    );
    if (otherDates.length > 0) return "other-day";
    return "unplanned";
  };

  // Mutations
  const toggleDayPlanMutation = useMutation({
    mutationFn: async ({ spotId, date, assign }) => {
      const current = (dayPlansData || []).find((dp) => dp.date === date) || { spots: [] };
      let planSpots = current?.spots || [];
      if (assign) {
        if (!planSpots.some((s) => s.id === spotId)) {
          planSpots = [...planSpots, { id: spotId, rank: planSpots.length }];
        }
      } else {
        planSpots = planSpots.filter((s) => s.id !== spotId);
      }
      return apiPut(`/trips/${tripId}/day-plans/${memberId}/${date}`, {
        spots: planSpots.map((s, idx) => ({ spot_id: s.id, rank: idx })),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "day-plans", memberId] });
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "all-members-day-plans"] });
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "day-plan"] });
    },
  });

  const quickAddMutation = useMutation({
    mutationFn: ({ sourceUrl }) =>
      apiPost(`/trips/${tripId}/spots/preview`, {
        source_url: sourceUrl,
      }),
    onSuccess: (data, variables) => {
      setQuickAddError(null);
      setPreviewError(null);
      setPreviewSpot(data);
      setPreviewUrl(data?.source_url || variables.sourceUrl);
      if (!variables.fromModal) {
        setPreviewCategoryIds([]);
      }
    },
    onError: (_err, variables) => {
      const msg = "Unable to find the spot. The link must be a Google Maps link";
      if (variables?.fromModal) {
        setPreviewError(msg);
      } else {
        setQuickAddError(msg);
      }
    },
  });

  const savePreviewSpotMutation = useMutation({
    mutationFn: () =>
      apiPost(
        `/trips/${tripId}/spots`,
        buildSpotCreatePayload(previewSpot, { categoryIds: previewCategoryIds })
      ),
    onSuccess: (createdSpot) => {
      setPreviewSpot(null);
      setPreviewUrl("");
      setPreviewCategoryIds([]);
      setPreviewError(null);
      setQuickAddUrl("");
      setQuickAddError(null);
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] === "trip" && String(q.queryKey[1]) === String(tripId),
      });
      if (createdSpot?.id) {
        setNewlyAddedSpotId(createdSpot.id);
        setSelectedSpotId(createdSpot.id);
        if (map && createdSpot.latitude && createdSpot.longitude) {
          map.panTo({ lat: createdSpot.latitude, lng: createdSpot.longitude });
        }
      }
    },
  });

  const updateSpotMutation = useMutation({
    mutationFn: ({ spotId, payload }) =>
      apiPatch(`/trips/${tripId}/spots/${spotId}`, { spot: payload }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "spots"] });
    },
  });

  const deleteSpotMutation = useMutation({
    mutationFn: (spotId) => apiDelete(`/trips/${tripId}/spots/${spotId}`),
    onSuccess: () => {
      setSelectedSpotId(null);
      setNewlyAddedSpotId(null);
      queryClient.invalidateQueries({
        predicate: (q) => q.queryKey[0] === "trip" && String(q.queryKey[1]) === String(tripId),
      });
    },
  });

  const handleQuickAddSubmit = (e) => {
    e.preventDefault();
    if (!quickAddUrl.trim()) return;
    setQuickAddError(null);
    quickAddMutation.mutate({ sourceUrl: quickAddUrl.trim(), fromModal: false });
  };

  // Initialize Google Maps
  useEffect(() => {
    if (window.google && window.google.maps) {
      initMap();
      return;
    }

    const existingScript = document.getElementById("google-maps-script");
    if (existingScript) {
      existingScript.addEventListener("load", initMap);
      return;
    }

    const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
    const script = document.createElement("script");
    script.id = "google-maps-script";
    script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = initMap;
    script.onerror = () => {
      console.error("Failed to load Google Maps script.");
    };
    document.head.appendChild(script);

    return () => {
      if (script) {
        script.removeEventListener("load", initMap);
      }
    };
  }, []);

  const initMap = () => {
    if (!mapRef.current) return;

    let center = { lat: 35.6762, lng: 139.6503 };
    if (spots && spots.length > 0 && spots[0].latitude && spots[0].longitude) {
      center = { lat: spots[0].latitude, lng: spots[0].longitude };
    }

    const mapInstance = new window.google.maps.Map(mapRef.current, {
      center,
      zoom: 13,
      disableDefaultUI: false,
      gestureHandling: "greedy",
      styles: MUTED_MAP_STYLE,
    });

    mapInstance.addListener("click", () => {
      setSelectedSpotId(null);
      setNewlyAddedSpotId(null);
    });

    mapInstance.addListener("idle", () => {
      const c = mapInstance.getCenter();
      if (c) {
        setViewportBias({ lat: c.lat(), lng: c.lng(), radius: 50000 });
      }
    });

    const overlay = new window.google.maps.OverlayView();
    overlay.draw = () => {};
    overlay.setMap(mapInstance);
    overlayRef.current = overlay;

    setMap(mapInstance);
  };

  // Render markers on Google Map
  useEffect(() => {
    if (!map || !window.google || !window.google.maps) return;

    markersRef.current.forEach((m) => m.setMap(null));
    markersRef.current = [];

    const bounds = new window.google.maps.LatLngBounds();
    let hasPoints = false;

    formattedSpots.forEach((spot) => {
      if (!spot.latitude || !spot.longitude) return;
      const pos = { lat: spot.latitude, lng: spot.longitude };

      const isSelected = spot.id === selectedSpotId;
      const isHovered = spot.id === hoveredSpotId;
      const status = getSpotPlanStatus(spot.id);

      const matchesCategory =
        activeCategories.length === 0 ||
        spot.categories.some((c) => activeCategories.includes(c));
      const isDimmedByCategory = activeCategories.length > 0 && !matchesCategory;
      const isEmphasizedByCategory = activeCategories.length > 0 && matchesCategory;

      if (!isDimmedByCategory) {
        hasPoints = true;
        bounds.extend(pos);
      }

      const matchingCat =
        activeCategories.length > 0
          ? spot.categories.find((c) => activeCategories.includes(c)) || spot.categories[0]
          : spot.categories[0];
      const catColor = (matchingCat && categoryColors[matchingCat]) || "#2B6E6E";

      const isActivePin = isSelected || isHovered;
      const isEmphasizedByDay = isSpotEmphasizedOnMap({
        spotId: spot.id,
        selectedDateIdx,
        rawDates,
        myPlanByDate,
        allMembersDayPlans,
        showEveryone,
      });
      const isGreyedOut = (selectedDateIdx !== null && !isEmphasizedByDay) || isDimmedByCategory;
      const dayAssignment = getSpotDayAssignment(spot, dayPlansData, rawDates);
      const singleDayNumber =
        dayAssignment.kind === "single" ? dayAssignment.dayNumbers[0] : null;
      const isMultipleDays = dayAssignment.kind === "multiple";
      const hasDayBadge = singleDayNumber !== null || isMultipleDays;
      const spotMemberDays = spotMemberDaysMap[spot.id] || [];
      const hasMemberOverlap = spotMemberDays.length > 1;
      const { visible: pinVisibleMembers, overflow: pinMemberOverflow } =
        getMemberIconStackData(spotMemberDays, 2);
      const pinFill = isGreyedOut ? "#94A3B8" : catColor;
      const radius = isSelected ? 15 : isHovered ? 13 : isEmphasizedByCategory ? 12 : 11;
      const strokeWidth = isSelected ? 3 : 2.5;
      const strokeColor = isActivePin ? "#0F172A" : "#FFFFFF";
      const opacity = isDimmedByCategory ? 0.45 : isGreyedOut ? 0.85 : 1;
      const pad = isActivePin ? 10 : hasDayBadge || hasMemberOverlap ? 11 : 6;
      const svgSize = (radius + strokeWidth + pad) * 2;
      const center = svgSize / 2;
      const glyphRadius = isSelected ? 4.5 : 3.5;
      const haloMarkup = isActivePin
        ? `<circle data-pin-halo="true" cx="${center}" cy="${center}" r="${radius + (isSelected ? 5 : 4)}" fill="none" stroke="#0F172A" stroke-opacity="${isSelected ? 0.28 : 0.18}" stroke-width="${isSelected ? 4 : 3}" />`
        : "";
      const badgeCx = center + radius * 0.72;
      const badgeCy = center - radius * 0.72;
      const badgeRadius = 7.5;
      const dayBadgeMarkup =
        singleDayNumber !== null
          ? `<g data-day-badge="${singleDayNumber}">
          <circle cx="${badgeCx}" cy="${badgeCy}" r="${badgeRadius}" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.5" />
          <text x="${badgeCx}" y="${badgeCy}" text-anchor="middle" dominant-baseline="central" fill="#FFFFFF" font-family="Inter, system-ui, sans-serif" font-size="9" font-weight="700">${singleDayNumber}</text>
        </g>`
          : isMultipleDays
          ? `<g data-day-badge="multiple">
          <circle cx="${badgeCx}" cy="${badgeCy}" r="${badgeRadius}" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.5" />
          <rect x="${badgeCx - 3.6}" y="${badgeCy - 3.2}" width="5.2" height="4.4" rx="1" fill="none" stroke="#FFFFFF" stroke-width="1.2" />
          <rect x="${badgeCx - 1.6}" y="${badgeCy - 1.2}" width="5.2" height="4.4" rx="1" fill="#0F172A" stroke="#FFFFFF" stroke-width="1.2" />
        </g>`
          : "";

      const memberBadgeY = center + radius * 0.72;
      const memberBadgeStartX = center + radius * 0.35;
      const memberBadgeMarkup = hasMemberOverlap
        ? `<g data-member-stack="true" data-member-count="${spotMemberDays.length}">
          ${pinVisibleMembers
            .map((md, idx) => {
              const cx = memberBadgeStartX + idx * 7;
              return `<circle cx="${cx}" cy="${memberBadgeY}" r="5.5" fill="${md.color}" stroke="#FFFFFF" stroke-width="1.2" />
              <text x="${cx}" y="${memberBadgeY}" text-anchor="middle" dominant-baseline="central" fill="#FAF7F1" font-family="Inter, system-ui, sans-serif" font-size="6.5" font-weight="700">${md.initials}</text>`;
            })
            .join("")}
          ${
            pinMemberOverflow > 0
              ? `<circle cx="${memberBadgeStartX + pinVisibleMembers.length * 7}" cy="${memberBadgeY}" r="5.5" fill="#1F2E35" stroke="#FFFFFF" stroke-width="1.2" />
              <text x="${memberBadgeStartX + pinVisibleMembers.length * 7}" y="${memberBadgeY}" text-anchor="middle" dominant-baseline="central" fill="#FAF7F1" font-family="Inter, system-ui, sans-serif" font-size="5.5" font-weight="700">+${pinMemberOverflow}</text>`
              : ""
          }
        </g>`
        : "";

      const pinSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgSize}" height="${svgSize}" viewBox="0 0 ${svgSize} ${svgSize}">
        <defs>
          <filter id="pin-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#000000" flood-opacity="0.25" />
          </filter>
        </defs>
        ${haloMarkup}
        <g opacity="${opacity}" filter="url(#pin-shadow)">
          <circle cx="${center}" cy="${center}" r="${radius}" fill="${pinFill}" stroke="${strokeColor}" stroke-width="${strokeWidth}" />
          <circle cx="${center}" cy="${center}" r="${glyphRadius}" fill="#FFFFFF" />
          ${dayBadgeMarkup}
          ${memberBadgeMarkup}
        </g>
      </svg>`;

      const svgIcon = {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(pinSvg)}`,
        scaledSize: new window.google.maps.Size(svgSize, svgSize),
        anchor: new window.google.maps.Point(center, center),
      };

      const marker = new window.google.maps.Marker({
        position: pos,
        map,
        title: spot.name,
        icon: svgIcon,
        zIndex: isSelected
          ? 200
          : isHovered
          ? 150
          : isGreyedOut
          ? 5
          : isEmphasizedByCategory
          ? 20
          : 10,
      });

      marker.addListener("click", () => {
        setSelectedSpotId(spot.id);
        setNewlyAddedSpotId(null);
      });
      marker.addListener("mouseover", () => {
        setHoveredSpotId(spot.id);
        const proj = overlayRef.current?.getProjection();
        if (proj) {
          const pt = proj.fromLatLngToContainerPixel(marker.getPosition());
          if (pt) setHoveredPinPos({ x: pt.x, y: pt.y });
        }
      });
      marker.addListener("mouseout", () => {
        setHoveredSpotId((prev) => (prev === spot.id ? null : prev));
        setHoveredPinPos(null);
      });

      markersRef.current.push(marker);
    });

    // Render relevant accommodation markers (all trip stays when on Stays tab)
    mapAccommodations.forEach((acc) => {
      if (!acc.latitude || !acc.longitude) return;
      hasPoints = true;
      const accPos = { lat: acc.latitude, lng: acc.longitude };
      bounds.extend(accPos);

      const isActive = acc.id === focusedAccommodationId;
      const homeSvgPath = "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z";
      const accIcon = {
        path: homeSvgPath,
        fillColor: isActive ? "#4F46E5" : "#6366F1",
        fillOpacity: 1,
        strokeColor: "#FFFFFF",
        strokeWeight: isActive ? 2 : 1.5,
        scale: isActive ? 1.4 : 1.1,
        anchor: new window.google.maps.Point(12, 12),
      };

      const accMarker = new window.google.maps.Marker({
        position: accPos,
        map,
        title: `Accommodation: ${acc.name}`,
        icon: accIcon,
        zIndex: isActive ? 200 : 120,
      });

      accMarker.addListener("click", () => {
        setActiveAccommodationId(acc.id);
      });

      markersRef.current.push(accMarker);
    });

    if (hasPoints && !selectedSpotId && !hoveredSpotId && activeTab !== "stays") {
      map.fitBounds(bounds);
    }
  }, [
    map,
    formattedSpots,
    selectedSpotId,
    hoveredSpotId,
    mapAccommodations,
    focusedAccommodationId,
    activeTab,
    myPlanByDate,
    dayPlansData,
    allMembersDayPlans,
    spotMemberDaysMap,
    showEveryone,
    rawDates,
    selectedDateIdx,
    selectedRawDate,
    activeCategories,
    categoryColors,
  ]);

  const handleSaveNote = () => {
    if (!selectedSpot) return;
    setEditingNote(false);
    if (noteDraft.trim() !== (selectedSpot.note || "")) {
      updateSpotMutation.mutate({
        spotId: selectedSpot.id,
        payload: { note: noteDraft.trim() },
      });
    }
  };

  const handleToggleSpotCategory = (catObj) => {
    if (!selectedSpot) return;
    const currentCatIds = (selectedSpot.categories || [])
      .map((name) => tripCategories.find((c) => c.name === name)?.id)
      .filter(Boolean);
    const nextIds = currentCatIds.includes(catObj.id)
      ? currentCatIds.filter((id) => id !== catObj.id)
      : [...currentCatIds, catObj.id];

    updateSpotMutation.mutate({
      spotId: selectedSpot.id,
      payload: { category_ids: nextIds },
    });
  };

  const formatShortDate = (isoStr) => {
    const idx = rawDates.indexOf(isoStr);
    return idx >= 0 ? formattedDates[idx] : isoStr;
  };

  const renderDayChips = (spot) => {
    const { dayNumbers } = getSpotDayAssignment(spot, dayPlansData, rawDates);
    if (dayNumbers.length === 0) {
      return (
        <span
          style={{
            fontFamily: "var(--font-ibm-plex-mono), monospace",
            fontSize: "10.5px",
            color: "var(--color-muted)",
          }}
        >
          Not assigned to a day
        </span>
      );
    }
    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px" }}>
        {dayNumbers.map((dayNum) => {
          const shortDate = formattedDates[dayNum - 1] || rawDates[dayNum - 1] || "";
          const isFocused = selectedDateIdx !== null && selectedDateIdx === dayNum - 1;
          return (
            <span
              key={dayNum}
              data-focused-day={isFocused ? "true" : "false"}
              style={{
                display: "inline-flex",
                alignItems: "center",
                borderRadius: "9999px",
                padding: "2px 8px",
                fontFamily: "var(--font-ibm-plex-mono), monospace",
                fontSize: "10.5px",
                fontWeight: isFocused ? 600 : 500,
                background: isFocused ? "var(--color-ink)" : "#FAF7F1",
                color: isFocused ? "#FFFFFF" : "var(--color-ink)",
                border: isFocused
                  ? "1px solid var(--color-ink)"
                  : "1px solid var(--color-border)",
                whiteSpace: "nowrap",
              }}
            >
              {shortDate ? `Day ${dayNum} · ${shortDate}` : `Day ${dayNum}`}
            </span>
          );
        })}
      </div>
    );
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        flex: 1,
        minHeight: 0,
        borderTop: "1px solid var(--color-border)",
        overflow: "hidden",
        background: "#FFFFFF",
      }}
    >
      {/* Workspace: Docked Full-Height Master Spots Panel + Map Canvas */}
      <div style={{ display: "flex", flex: 1, minHeight: 0, width: "100%" }}>
        {/* Docked Full-Height Master Spots Side Panel */}
        {!isPanelCollapsed && (
        <aside
          data-testid="master-spots-panel"
          style={{
            width: `${panelWidth}px`,
            flexShrink: 0,
            height: "100%",
            overflowY: "auto",
            borderRight: "1px solid var(--color-border)",
            background: "#FFFFFF",
            display: "flex",
            flexDirection: "column",
          }}
        >
          {/* 4-Tab Sidebar Navigation + Collapse */}
          <div
            style={{
              padding: "8px 10px",
              borderBottom: "1px solid var(--color-border)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
              flexShrink: 0,
              background: "#FFFFFF",
            }}
          >
            <nav
              data-testid="workspace-sidebar-tabs"
              style={{
                flex: 1,
                display: "grid",
                gridTemplateColumns: "repeat(4, 1fr)",
                gap: "4px",
              }}
            >
              {[
                { key: "spots", label: "Spots", icon: MapPin },
                { key: "stays", label: "Stays", icon: Home },
                { key: "plans", label: "Plans", icon: CalendarDays },
                { key: "flights", label: "Flights", icon: Plane },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    data-testid={`workspace-tab-${tab.key}`}
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      border: "none",
                      borderRadius: "8px",
                      padding: "7px 4px",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: "4px",
                      background: isActive ? "var(--color-ink)" : "transparent",
                      color: isActive ? "var(--color-parchment)" : "var(--color-muted)",
                    }}
                  >
                    <Icon size={13} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              aria-label="Collapse panel"
              onClick={() => setIsPanelCollapsed(true)}
              style={{
                background: "transparent",
                border: "1px solid var(--color-border)",
                borderRadius: "6px",
                padding: "4px 6px",
                fontSize: "12px",
                lineHeight: 1.2,
                color: "var(--color-ink)",
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              «
            </button>
          </div>

          {activeTab === "stays" && (
            <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
              <AccommodationSummary
                trip={trip}
                focusedAccommodationId={focusedAccommodationId}
                onFocusAccommodation={handleFocusAccommodation}
                onAddAccommodation={() =>
                  onOpenAccommodationModal && onOpenAccommodationModal({ mode: "add" })
                }
                onFillNight={({ startDate, endDate }) =>
                  onOpenAccommodationModal &&
                  onOpenAccommodationModal({
                    mode: "add",
                    initialStartDate: startDate,
                    initialEndDate: endDate,
                  })
                }
                onEdit={(accommodation) =>
                  onOpenAccommodationModal &&
                  onOpenAccommodationModal({ mode: "edit", accommodation })
                }
              />
            </div>
          )}

          {activeTab === "plans" && (
            <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
              <DayPlanTab
                trip={trip}
                spots={spots}
                memberId={memberId}
                selectedDateIdx={selectedDateIdx}
                onSelectDateIdx={setSelectedDateIdx}
                showEveryone={showEveryone}
                onToggleShowEveryone={setShowEveryone}
                allMembersDayPlans={allMembersDayPlans}
                spotMemberDaysMap={spotMemberDaysMap}
              />
            </div>
          )}

          {activeTab === "flights" && (
            <div style={{ flex: 1, overflowY: "auto", padding: "12px" }}>
              <FlightSummary trip={trip} />
            </div>
          )}

          {activeTab === "spots" && (
          <>
          {/* Quick-add Spot via Google Places search or Maps URL paste */}
          <div
            style={{
              padding: "10px 12px",
              borderBottom: "1px solid var(--color-border)",
              flexShrink: 0,
              background: "#FFFFFF",
            }}
          >
            <PlaceSearchInput
              onSelectPlace={(place) => onSelectPlace && onSelectPlace(place)}
              onPasteMapsUrl={(url) => {
                setQuickAddError(null);
                quickAddMutation.mutate({ sourceUrl: url, fromModal: false });
              }}
              placeholder="Search for a place or address..."
              biasLat={viewportBias.lat}
              biasLng={viewportBias.lng}
              disabled={quickAddMutation.isPending}
            />
            {quickAddError && (
              <div style={{ marginTop: "6px", fontSize: "12px", color: "#B84A39" }}>
                {quickAddError}
              </div>
            )}
          </div>

          {/* Day Selector Pill Strip */}
          <div
            data-testid="panel-day-selector"
            style={{
              display: "flex",
              gap: "6px",
              overflowX: "auto",
              padding: "8px 12px",
              borderBottom: "1px solid var(--color-border)",
              flexShrink: 0,
            }}
          >
            <button
              type="button"
              onClick={() => setSelectedDateIdx(null)}
              aria-pressed={selectedDateIdx === null}
              style={{
                flexShrink: 0,
                border:
                  selectedDateIdx === null
                    ? "1.5px solid var(--color-ink)"
                    : "1.5px solid var(--color-border)",
                borderRadius: "9999px",
                padding: "3px 10px",
                background: selectedDateIdx === null ? "var(--color-ink)" : "#FFFFFF",
                color: selectedDateIdx === null ? "#FFFFFF" : "var(--color-ink)",
                fontFamily: "var(--font-inter), sans-serif",
                fontSize: "12px",
                fontWeight: 600,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              All Days
            </button>
            {rawDates.map((iso, idx) => {
              const isSelected = selectedDateIdx === idx;
              const label = formatShorthandDayLabel(iso) || formattedDates[idx] || iso;
              return (
                <button
                  key={iso}
                  type="button"
                  data-testid={`panel-day-pill-${iso}`}
                  onClick={() => setSelectedDateIdx(idx)}
                  aria-pressed={isSelected}
                  style={{
                    flexShrink: 0,
                    border: isSelected
                      ? "1.5px solid var(--color-ink)"
                      : "1.5px solid var(--color-border)",
                    borderRadius: "9999px",
                    padding: "4px 10px",
                    background: isSelected ? "var(--color-ink)" : "#FFFFFF",
                    color: isSelected ? "#FFFFFF" : "var(--color-ink)",
                    fontFamily: "var(--font-inter), sans-serif",
                    fontSize: "12px",
                    fontWeight: 600,
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Category Filter Pills */}
          <div
            data-testid="panel-category-filters"
            style={{
              display: "flex",
              gap: "5px",
              flexWrap: "wrap",
              alignItems: "center",
              padding: "8px 12px",
              borderBottom: "1px solid var(--color-border)",
              flexShrink: 0,
            }}
          >
            {allCategories.map((cat) => {
              const isActive = activeCategories.includes(cat);
              const color = categoryColors[cat] || "#2B6E6E";
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  aria-pressed={isActive}
                  style={{
                    border: `1.5px solid ${color}`,
                    background: isActive ? color : "#FFFFFF",
                    color: isActive ? "#FFFFFF" : color,
                    borderRadius: "20px",
                    padding: "2px 9px",
                    fontFamily: "var(--font-inter), sans-serif",
                    fontSize: "11.5px",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  {cat}
                </button>
              );
            })}
            {activeCategories.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveCategories([])}
                style={{
                  border: "none",
                  background: "none",
                  color: "var(--color-muted)",
                  fontSize: "11.5px",
                  cursor: "pointer",
                  textDecoration: "underline",
                }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              data-testid="manage-categories-button"
              aria-label="Manage categories"
              onClick={() => setShowManageCategories(true)}
              style={{
                border: "1px solid var(--color-border)",
                borderRadius: "999px",
                padding: "2px 9px",
                fontSize: "11.5px",
                fontWeight: 500,
                background: showManageCategories ? "var(--color-ink)" : "transparent",
                color: showManageCategories ? "var(--color-parchment)" : "var(--color-muted)",
                cursor: "pointer",
              }}
            >
              Manage
            </button>
          </div>

          {showManageCategories && (
            <EditCategoriesModal
              tripId={tripId}
              onClose={() => setShowManageCategories(false)}
            />
          )}

          <div style={{ flex: 1, overflowY: "auto", padding: "8px" }}>
            {selectedDateIdx === null && (
              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-start",
                  marginBottom: "8px",
                }}
              >
                <div
                  role="group"
                  aria-label="Group by"
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    border: "1px solid var(--color-border)",
                    borderRadius: "6px",
                    overflow: "hidden",
                    fontSize: "11px",
                    fontFamily: "var(--font-ibm-plex-mono), monospace",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setGroupBy("category")}
                    aria-pressed={groupBy === "category"}
                    style={{
                      padding: "3px 8px",
                      border: "none",
                      cursor: "pointer",
                      background: groupBy === "category" ? "var(--color-ink)" : "transparent",
                      color: groupBy === "category" ? "#FFFFFF" : "var(--color-muted)",
                      fontWeight: groupBy === "category" ? 600 : 400,
                    }}
                  >
                    Category
                  </button>
                  <button
                    type="button"
                    onClick={() => setGroupBy("day")}
                    aria-pressed={groupBy === "day"}
                    style={{
                      padding: "3px 8px",
                      border: "none",
                      borderLeft: "1px solid var(--color-border)",
                      cursor: "pointer",
                      background: groupBy === "day" ? "var(--color-ink)" : "transparent",
                      color: groupBy === "day" ? "#FFFFFF" : "var(--color-muted)",
                      fontWeight: groupBy === "day" ? 600 : 400,
                    }}
                  >
                    Day
                  </button>
                </div>
              </div>
            )}
            {visibleSpots.length === 0 ? (
              <div
                style={{
                  padding: "24px 12px",
                  textAlign: "center",
                  color: "var(--color-muted)",
                  fontSize: "13px",
                }}
              >
                No spots match the current filter.
              </div>
            ) : (
              (() => {
                const { groups, ideas } =
                  groupBy === "day"
                    ? groupSpotsByDay(visibleSpots, dayPlansData, rawDates)
                    : groupSpotsByCategory(visibleSpots, tripCategories);

                const renderSpotCard = (spot, keyPrefix) => {
                  const isSelected = spot.id === selectedSpotId;
                  const isHovered = spot.id === hoveredSpotId;
                  return (
                    <div
                      key={`${keyPrefix}-${spot.id}`}
                      onClick={() => setSelectedSpotId(spot.id)}
                      onMouseEnter={() => setHoveredSpotId(spot.id)}
                      onMouseLeave={() => setHoveredSpotId(null)}
                      style={{
                        borderRadius: "10px",
                        outline: isSelected
                          ? "1.5px solid var(--color-ink)"
                          : isHovered
                          ? "1px solid var(--color-muted)"
                          : "none",
                        cursor: "pointer",
                      }}
                    >
                      <SpotCard
                        spot={spot}
                        categories={categoriesQuery.data || []}
                        currentUserId={trip.current_user_id}
                        memberDays={spotMemberDaysMap[spot.id] || []}
                      />
                    </div>
                  );
                };

                return (
                  <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                    {groups.map((group) => (
                      <section key={group.id} data-testid={`spot-group-${group.id}`}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "2px 4px 6px",
                            fontFamily: "var(--font-ibm-plex-mono), monospace",
                            fontSize: "11px",
                            fontWeight: 600,
                            letterSpacing: "0.04em",
                            textTransform: "uppercase",
                            color: group.color || "var(--color-muted)",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "6px" }}>
                            {group.color && (
                              <span
                                style={{
                                  width: "8px",
                                  height: "8px",
                                  borderRadius: "50%",
                                  background: group.color,
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            {group.label}
                          </span>
                          <span>{group.spots.length}</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {group.spots.map((spot) => renderSpotCard(spot, group.id))}
                        </div>
                      </section>
                    ))}

                    {ideas.length > 0 && (
                      <section
                        data-testid="spot-group-ideas"
                        style={{
                          borderTop: "1px dashed var(--color-border)",
                          paddingTop: "10px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "2px 4px 6px",
                            fontFamily: "var(--font-ibm-plex-mono), monospace",
                            fontSize: "11px",
                            fontWeight: 600,
                            letterSpacing: "0.04em",
                            textTransform: "uppercase",
                            color: "var(--color-muted)",
                          }}
                        >
                          <span>Ideas</span>
                          <span>{ideas.length}</span>
                        </div>
                        <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                          {ideas.map((spot) => renderSpotCard(spot, "ideas"))}
                        </div>
                      </section>
                    )}
                  </div>
                );
              })()
            )}
          </div>
          </>
          )}
        </aside>
        )}

        {/* Draggable Resize Handle */}
        <div
          data-testid="panel-resize-handle"
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize Master Spots panel"
          onMouseDown={handleResizeMouseDown}
          style={{
            width: "6px",
            flexShrink: 0,
            cursor: "col-resize",
            background: "transparent",
            zIndex: 10,
          }}
        />

        {/* Map Canvas (fills remaining width & height) */}
        <div
          data-testid="map-canvas"
          style={{ position: "relative", flex: 1, minWidth: 0, height: "100%", minHeight: 0 }}
        >
          {isPanelCollapsed && (
            <button
              type="button"
              aria-label="Expand panel"
              onClick={() => setIsPanelCollapsed(false)}
              style={{
                position: "absolute",
                top: "12px",
                left: "12px",
                zIndex: 10,
                background: "#FFFFFF",
                border: "1px solid var(--color-border)",
                borderRadius: "8px",
                padding: "6px 10px",
                fontSize: "12px",
                fontWeight: 500,
                color: "var(--color-ink)",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.12)",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: "6px",
              }}
            >
              <span>»</span>
              <span>Spots</span>
            </button>
          )}
          <div
            ref={mapRef}
            style={{
              width: "100%",
              height: "100%",
              background: "#F4EFE6",
            }}
          />

          {/* Anchored Map Legend */}
          <div
            data-testid="map-legend"
            style={{
              position: "absolute",
              bottom: "12px",
              left: "12px",
              zIndex: 10,
              display: "flex",
              gap: "12px",
              flexWrap: "wrap",
              fontSize: "11px",
              color: "var(--color-muted)",
              alignItems: "center",
              padding: "6px 10px",
              border: "1px solid var(--color-border)",
              borderRadius: "8px",
              background: "rgba(250, 247, 241, 0.94)",
              backdropFilter: "blur(4px)",
              boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)",
              maxWidth: "calc(100% - 24px)",
            }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#1F2E35",
                  display: "inline-block",
                }}
              />
              On my plan for this day
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#A99F8B",
                  display: "inline-block",
                }}
              />
              On my plan for another day
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  background: "#FAF7F1",
                  border: "2px solid #1F2E35",
                  display: "inline-block",
                }}
              />
              Not on my plan
            </span>
            <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "3px",
                  background: "#1F2E35",
                  display: "inline-block",
                }}
              />
              Active Accommodation
            </span>
            {hasOverlap && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "3px",
                    background: "#FFFFFF",
                    border: "1.5px dashed #8A8270",
                    display: "inline-block",
                  }}
                />
                Other Accommodation on this date
              </span>
            )}
          </div>

        {/* Hover Preview Card (positioned next to hovered pin, styled like side panel) */}
        {hoveredSpot && hoveredSpot.id !== selectedSpotId && hoveredPinPos && (
          <div
            data-testid="spot-hover-card"
            style={{
              position: "absolute",
              top: `${Math.max(8, hoveredPinPos.y - 16)}px`,
              left: `${hoveredPinPos.x + 18}px`,
              zIndex: 15,
              background: "#FFFFFF",
              color: "var(--color-ink)",
              border: "1.5px solid var(--color-ink)",
              borderRadius: "10px",
              padding: "12px 14px",
              maxWidth: "280px",
              boxShadow: "0 4px 16px rgba(31,46,53,0.16)",
              pointerEvents: "none",
              display: "flex",
              flexDirection: "column",
              gap: "6px",
            }}
          >
            <div
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontSize: "15px",
                fontWeight: 600,
                color: "var(--color-ink)",
                lineHeight: 1.25,
              }}
            >
              {hoveredSpot.name}
            </div>
            {hoveredSpot.categories.length > 0 && (
              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap" }}>
                {hoveredSpot.categories.map((cat) => (
                  <StampBadge key={cat} label={cat} categoryColors={categoryColors} />
                ))}
              </div>
            )}
            {hoveredSpot.address && (
              <div style={{ fontSize: "12px", color: "var(--color-muted)" }}>
                {hoveredSpot.address}
              </div>
            )}
            {hoveredSpot.note && (
              <div
                style={{
                  fontSize: "12px",
                  fontStyle: "italic",
                  color: "var(--color-ink)",
                  background: "#FAF7F1",
                  padding: "4px 7px",
                  borderRadius: "6px",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                “{hoveredSpot.note}”
              </div>
            )}
            <div
              style={{
                paddingTop: "4px",
                borderTop: "1px solid var(--color-border)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
              }}
            >
              {renderDayChips(hoveredSpot)}
              <MemberIconStack
                memberDays={spotMemberDaysMap[hoveredSpot.id] || []}
                size={20}
                tooltipAlign="right"
                testId={`pin-hover-member-stack-${hoveredSpot.id}`}
              />
            </div>
            {(spotMemberDaysMap[hoveredSpot.id] || []).length > 0 && (
              <div
                data-testid={`pin-hover-member-details-${hoveredSpot.id}`}
                style={{
                  paddingTop: "4px",
                  borderTop: "1px solid var(--color-border)",
                  display: "flex",
                  flexDirection: "column",
                  gap: "3px",
                }}
              >
                {(spotMemberDaysMap[hoveredSpot.id] || []).map((entry) => (
                  <div
                    key={`${entry.memberId}-${entry.date}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "8px",
                      fontSize: "11.5px",
                      color: "var(--color-ink)",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                        fontWeight: 500,
                      }}
                    >
                      <span
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          background: entry.color,
                          flexShrink: 0,
                        }}
                      />
                      {entry.name}
                    </span>
                    <span style={{ color: "var(--color-muted)", whiteSpace: "nowrap" }}>
                      {entry.dayLabel}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Accommodation Overlay (top-right of map) */}
        <div
          style={{
            position: "absolute",
            top: "12px",
            right: "12px",
            zIndex: 12,
            background: "#FAF7F1",
            border: "1px solid var(--color-border)",
            borderRadius: "10px",
            padding: selectedSpot ? "6px 10px" : "9px 12px",
            boxShadow: "0 2px 10px rgba(31,46,53,0.14)",
            maxWidth: "230px",
          }}
        >
          {selectedSpot ? (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "12px",
                fontWeight: 600,
                color: "var(--color-ink)",
              }}
            >
              <Home size={12} />
              <span>
                {relevantAccommodations.find((a) => a.id === effectiveActiveId)?.name ||
                  `No stay for ${selectedFormattedDate}`}
              </span>
            </div>
          ) : (
            <>
              <div
                style={{
                  fontFamily: "var(--font-ibm-plex-mono), monospace",
                  fontSize: "10px",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                  color: "var(--color-muted)",
                  marginBottom: "4px",
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                }}
              >
                <Home size={11} />
                Stay for {selectedFormattedDate}
              </div>

              {relevantAccommodations.length === 0 && (
                <div style={{ fontSize: "12px", color: "var(--color-muted)" }}>
                  No Accommodation set for {selectedFormattedDate}. Add one in Stays.
                </div>
              )}

              {relevantAccommodations.length === 1 && (
                <div style={{ fontSize: "12.5px", fontWeight: 500, color: "var(--color-ink)" }}>
                  {relevantAccommodations[0].name} · active
                </div>
              )}

              {hasOverlap && (
                <div>
                  <div style={{ fontSize: "11px", color: "#8A6017", marginBottom: "6px" }}>
                    {relevantAccommodations.length} stays overlap. Choose the active one:
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "5px" }}>
                    {relevantAccommodations.map((a) => {
                      const active = a.id === effectiveActiveId;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => setActiveAccommodationId(a.id)}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "7px",
                            padding: "5px 8px",
                            borderRadius: "6px",
                            border: active
                              ? "1.5px solid var(--color-ink)"
                              : "1px solid var(--color-border)",
                            background: active ? "#FFFFFF" : "transparent",
                            color: "var(--color-ink)",
                            fontSize: "12px",
                            fontWeight: active ? 600 : 400,
                            cursor: "pointer",
                            textAlign: "left",
                          }}
                        >
                          <span
                            style={{
                              width: "12px",
                              height: "12px",
                              borderRadius: "50%",
                              border: "1.5px solid var(--color-ink)",
                              background: active
                                ? "radial-gradient(var(--color-ink) 3.5px, #FFFFFF 4px)"
                                : "#FFFFFF",
                              flexShrink: 0,
                            }}
                          />
                          <span>{a.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Left Side Spot Panel (anchored to left of map) */}
        {selectedSpot && (
          <div
            data-testid="spot-detail-popover"
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              bottom: 0,
              width: "340px",
              maxWidth: "85%",
              background: "#FFFFFF",
              borderRight: "1.5px solid var(--color-ink)",
              padding: "16px 18px",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
              boxShadow: "4px 0 16px rgba(31,46,53,0.16)",
              zIndex: 20,
              overflowY: "auto",
            }}
          >
            {/* Top row: Day Plan toggle + ... + X */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {(() => {
                  const isOnDay = getSpotPlanStatus(selectedSpot.id) === "on-day";
                  return (
                    <button
                      type="button"
                      onClick={() =>
                        toggleDayPlanMutation.mutate({
                          spotId: selectedSpot.id,
                          date: selectedRawDate,
                          assign: !isOnDay,
                        })
                      }
                      title={
                        isOnDay
                          ? `On my plan for ${selectedFormattedDate}`
                          : `Add to my plan for ${selectedFormattedDate}`
                      }
                      aria-label={
                        isOnDay
                          ? `Remove from my plan for ${selectedFormattedDate}`
                          : `Add to my plan for ${selectedFormattedDate}`
                      }
                      style={{
                        width: "30px",
                        height: "30px",
                        borderRadius: "50%",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        border: "2px solid var(--color-ink)",
                        background: isOnDay ? "var(--color-ink)" : "#FFFFFF",
                        color: isOnDay ? "#FFFFFF" : "var(--color-ink)",
                        cursor: "pointer",
                      }}
                    >
                      {isOnDay ? <Check size={16} strokeWidth={2.5} /> : <Plus size={16} strokeWidth={2.5} />}
                    </button>
                  );
                })()}
                <span style={{ fontSize: "12px", color: "var(--color-muted)" }}>
                  {getSpotPlanStatus(selectedSpot.id) === "on-day"
                    ? `On my plan · ${selectedFormattedDate}`
                    : `Add to ${selectedFormattedDate}`}
                </span>
              </div>

              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                <Dropdown
                  isOpen={showMoreMenu}
                  onClose={() => setShowMoreMenu(false)}
                  align="right"
                  width="130px"
                  trigger={
                    <button
                      type="button"
                      onClick={() => setShowMoreMenu((v) => !v)}
                      aria-label="More options"
                      style={{
                        border: "none",
                        background: "none",
                        color: "var(--color-muted)",
                        cursor: "pointer",
                        display: "flex",
                        padding: "4px",
                      }}
                    >
                      <MoreHorizontal size={16} />
                    </button>
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowMoreMenu(false);
                      if (window.confirm("Are you sure you want to delete this?")) {
                        deleteSpotMutation.mutate(selectedSpot.id);
                      }
                    }}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "6px",
                      width: "100%",
                      border: "none",
                      background: "none",
                      color: "var(--color-rust)",
                      fontSize: "12.5px",
                      cursor: "pointer",
                      padding: "4px 6px",
                    }}
                  >
                    <Trash2 size={13} />
                    Delete Spot
                  </button>
                </Dropdown>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedSpotId(null);
                    setNewlyAddedSpotId(null);
                  }}
                  aria-label="Close panel"
                  style={{
                    border: "none",
                    background: "none",
                    color: "var(--color-muted)",
                    cursor: "pointer",
                    display: "flex",
                    padding: "4px",
                  }}
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Spot Photo */}
            <div style={{ borderRadius: "8px", overflow: "hidden", flexShrink: 0 }}>
              <SpotPhoto spot={selectedSpot} width="100%" height="150px" />
            </div>

            {/* Spot Name */}
            <div
              style={{
                fontFamily: "var(--font-fraunces), Georgia, serif",
                fontSize: "19px",
                fontWeight: 600,
                color: "var(--color-ink)",
                lineHeight: 1.25,
              }}
            >
              {selectedSpot.name}
            </div>

            {/* Categories */}
            <div style={{ display: "flex", gap: "5px", flexWrap: "wrap", alignItems: "center", position: "relative" }}>
              {selectedSpot.categories.map((cat) => (
                <StampBadge key={cat} label={cat} categoryColors={categoryColors} />
              ))}
              <button
                type="button"
                onClick={() => setShowCatPicker((v) => !v)}
                title="Add or edit categories"
                style={{
                  border: "1px solid var(--color-border)",
                  borderRadius: "4px",
                  padding: "1px 6px",
                  fontSize: "11px",
                  background: "#FFFFFF",
                  color: "var(--color-muted)",
                  cursor: "pointer",
                }}
              >
                +
              </button>

              {showCatPicker && (
                <div
                  style={{
                    position: "absolute",
                    top: "calc(100% + 6px)",
                    left: 0,
                    background: "#FFFFFF",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    padding: "6px",
                    boxShadow: "0 4px 12px rgba(31,46,53,0.15)",
                    zIndex: 30,
                    minWidth: "160px",
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                  }}
                >
                  {tripCategories.map((catObj) => {
                    const checked = selectedSpot.categories.includes(catObj.name);
                    return (
                      <button
                        key={catObj.id}
                        type="button"
                        onClick={() => handleToggleSpotCategory(catObj)}
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          padding: "4px 8px",
                          border: "none",
                          borderRadius: "5px",
                          background: checked ? "rgba(43,110,110,0.1)" : "transparent",
                          color: "var(--color-ink)",
                          fontSize: "12px",
                          cursor: "pointer",
                          textAlign: "left",
                        }}
                      >
                        <span>{catObj.name}</span>
                        {checked && <Check size={13} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Address */}
            {selectedSpot.address && (
              <div style={{ fontSize: "12.5px", color: "var(--color-muted)" }}>
                {selectedSpot.address}
              </div>
            )}

            {/* Note (full text, click to edit inline) */}
            {editingNote ? (
              <textarea
                autoFocus
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape") setEditingNote(false);
                }}
                onBlur={handleSaveNote}
                placeholder="Add a note..."
                style={{
                  width: "100%",
                  border: "1px solid var(--color-ink)",
                  borderRadius: "6px",
                  padding: "6px 8px",
                  fontSize: "12.5px",
                  color: "var(--color-ink)",
                  fontFamily: "var(--font-inter), sans-serif",
                  resize: "vertical",
                }}
              />
            ) : (
              <div
                onClick={() => setEditingNote(true)}
                title="Click to edit note"
                style={{
                  fontSize: "13px",
                  fontStyle: selectedSpot.note ? "italic" : "normal",
                  color: selectedSpot.note ? "var(--color-ink)" : "var(--color-muted)",
                  cursor: "pointer",
                  lineHeight: 1.45,
                  padding: "6px 8px",
                  borderRadius: "6px",
                  background: "#FAF7F1",
                }}
              >
                {selectedSpot.note ? `“${selectedSpot.note}”` : "Add a note"}
              </div>
            )}

            {/* Assigned days & member circles */}
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "8px",
                marginTop: "auto",
                paddingTop: "8px",
                borderTop: "1px solid var(--color-border)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                {(() => {
                  const myDates = rawDates.filter((d) =>
                    (myPlanByDate[d] || []).some((s) => s.id === selectedSpot.id)
                  );
                  if (myDates.length === 0) return null;
                  const onSelected = selectedDateIdx === null || myDates.includes(selectedRawDate);
                  const me = members[0] || { name: "N" };
                  return (
                    <span
                      title={`${me.name || "Me"} · ${myDates.map(formatShortDate).join(", ")}`}
                      style={{
                        width: "26px",
                        height: "26px",
                        borderRadius: "50%",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "11px",
                        fontWeight: 600,
                        flexShrink: 0,
                        background: onSelected ? "var(--color-ink)" : "#DDD8CE",
                        color: onSelected ? "#FFFFFF" : "#555",
                        border: onSelected ? "2px solid #FFFFFF" : "2px solid #A99F8B",
                        boxShadow: onSelected ? "0 0 0 1.5px var(--color-ink)" : "none",
                      }}
                    >
                      {(me.name || "N").charAt(0).toUpperCase()}
                    </span>
                  );
                })()}
                {renderDayChips(selectedSpot)}
                {newlyAddedSpotId === selectedSpot.id &&
                  getSpotDayAssignment(selectedSpot, dayPlansData, rawDates).kind === "none" && (
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm("Are you sure you want to delete this?")) {
                          deleteSpotMutation.mutate(selectedSpot.id);
                        }
                      }}
                      style={{
                        border: "none",
                        background: "none",
                        color: "var(--color-rust)",
                        textDecoration: "underline",
                        cursor: "pointer",
                        fontSize: "12px",
                        padding: 0,
                      }}
                    >
                      Undo
                    </button>
                  )}
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* Spot Preview Pop-up */}
      {previewSpot && (
        <SpotPreviewModal
          tripId={tripId}
          previewSpot={previewSpot}
          onClose={() => setPreviewSpot(null)}
          onSpotCreated={(createdSpot) => {
            setPreviewSpot(null);
            setPreviewUrl("");
            setPreviewCategoryIds([]);
            setPreviewError(null);
            setQuickAddUrl("");
            setQuickAddError(null);
            if (createdSpot?.id) {
              setNewlyAddedSpotId(createdSpot.id);
              setSelectedSpotId(createdSpot.id);
              if (map && createdSpot.latitude && createdSpot.longitude) {
                map.panTo({ lat: createdSpot.latitude, lng: createdSpot.longitude });
              }
            }
          }}
        />
      )}
    </div>
  );
}
