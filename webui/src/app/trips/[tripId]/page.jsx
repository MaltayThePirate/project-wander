"use client";

import { useState, useRef } from "react";
import { useParams } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { List as ListIcon, Map } from "lucide-react";
import MapView from "@/components/trip/MapView";
import { apiGet, apiPost, apiDelete } from "@/lib/api";
import { formatShortDate } from "@/lib/format";

import EditTripModal from "@/components/trip/EditTripModal";
import InviteModal from "@/components/trip/InviteModal";
import SpotPreviewModal from "@/components/trip/SpotPreviewModal";
import PlaceSearchInput from "@/components/trip/PlaceSearchInput";
import AddCategoryForm from "@/components/trip/AddCategoryForm";
import AccommodationModal from "@/components/trip/AccommodationModal";
import FlightSummary from "@/components/trip/FlightSummary";
import AccommodationSummary from "@/components/trip/AccommodationSummary";
import DayPlanTab from "@/components/trip/DayPlanTab";
import SpotCard from "@/components/trip/SpotCard";

export default function TripHomePage() {
  const params = useParams();
  const tripId = params?.tripId;

  const [view, setView] = useState("list"); // "list" | "map"
  const [activeTab, setActiveTab] = useState("spots"); // "spots" | "day-plan" | "flights" | "stays"
  const [showEditTripModal, setShowEditTripModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [hoveredMemberKey, setHoveredMemberKey] = useState(null);
  const [showAccommodationModal, setShowAccommodationModal] = useState(false);
  const [showManageCategories, setShowManageCategories] = useState(false);

  // Quick-add Spot state
  const [spotUrl, setSpotUrl] = useState("");
  const [previewSpot, setPreviewSpot] = useState(null);
  const [justAddedSpot, setJustAddedSpot] = useState(null);
  const [addSpotError, setAddSpotError] = useState(null);
  const spotInputRef = useRef(null);

  const queryClient = useQueryClient();

  const tripQuery = useQuery({
    queryKey: ["trip", tripId],
    queryFn: () => apiGet(`/trips/${tripId}`),
  });

  const spotsQuery = useQuery({
    queryKey: ["trip", tripId, "spots"],
    queryFn: () => apiGet(`/trips/${tripId}/spots`),
  });

  const categoriesQuery = useQuery({
    queryKey: ["trip", tripId, "categories"],
    queryFn: () => apiGet(`/trips/${tripId}/categories`),
  });

  const accommodationsQuery = useQuery({
    queryKey: ["trip", tripId, "accommodations"],
    queryFn: () => apiGet(`/trips/${tripId}/accommodations`),
  });

  const flightQuery = useQuery({
    queryKey: ["trip", tripId, "flights"],
    queryFn: () => apiGet(`/trips/${tripId}/flights`),
  });

  const addSpotMutation = useMutation({
    mutationFn: (sourceUrl) =>
      apiPost(`/trips/${tripId}/spots/preview`, {
        source_url: sourceUrl,
      }),
    onSuccess: (data) => {
      setAddSpotError(null);
      setPreviewSpot(data);
    },
    onError: (err) => {
      setJustAddedSpot(null);
      setAddSpotError(
        err.message || "Couldn't read that link. Paste a Google or Apple Maps link for the place."
      );
    },
  });

  const undoSpotMutation = useMutation({
    mutationFn: (spotId) => apiDelete(`/trips/${tripId}/spots/${spotId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "spots"] });
      setJustAddedSpot(null);
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (categoryId) => apiDelete(`/trips/${tripId}/categories/${categoryId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "categories"] });
      queryClient.invalidateQueries({ queryKey: ["trip", tripId, "spots"] });
    },
  });

  if (tripQuery.isLoading || spotsQuery.isLoading) {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "12px",
        }}
      >
        <div className="spinner" />
        <div className="eyebrow-label">Charting the route…</div>
      </div>
    );
  }

  if (tripQuery.isError) {
    return (
      <div style={{ padding: "28px 24px", color: "var(--color-rust)" }}>
        {tripQuery.error.message}
      </div>
    );
  }

  const trip = tripQuery.data;
  const spots = spotsQuery.data ?? [];
  const categories = categoriesQuery.data ?? [];
  const accommodations = accommodationsQuery.data ?? [];
  const flights = Array.isArray(flightQuery.data) ? flightQuery.data : [];
  const flightsCount = flights.length;

  const dateRangeLabel = `${formatShortDate(trip.start_date)}–${formatShortDate(trip.end_date)}`;
  const members = trip.members || (trip.owner ? [trip.owner] : [{ id: 1, name: "You" }]);

  const handleQuickAddSpot = (e) => {
    e.preventDefault();
    if (!spotUrl.trim()) return;
    addSpotMutation.mutate(spotUrl.trim());
  };

  const isMapView = view === "map";

  return (
    <div
      style={
        isMapView
          ? {
              height: "100dvh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              fontFamily: "var(--font-inter), sans-serif",
            }
          : { padding: "28px 24px 60px", fontFamily: "var(--font-inter), sans-serif" }
      }
    >
      <div
        style={
          isMapView
            ? {
                width: "100%",
                flex: 1,
                minHeight: 0,
                display: "flex",
                flexDirection: "column",
                position: "relative",
              }
            : { maxWidth: "1040px", margin: "0 auto" }
        }
      >
        {/* Header */}
        <div
          style={
            isMapView
              ? {
                  flexShrink: 0,
                  display: "flex",
                  justifyContent: "flex-start",
                  alignItems: "center",
                  gap: "12px",
                  padding: "8px 16px",
                }
              : {
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-end",
                  flexWrap: "wrap",
                  gap: "12px",
                  marginBottom: "16px",
                }
          }
        >
          <div>
            <div
              onClick={() => setShowEditTripModal(true)}
              className="eyebrow-label"
              title="Click to edit trip name or dates"
              style={{
                cursor: "pointer",
                marginBottom: "4px",
              }}
            >
              {trip.name} · {dateRangeLabel}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
              <h1
                style={{
                  fontFamily: "var(--font-fraunces), serif",
                  fontSize: "32px",
                  fontWeight: 600,
                  color: "var(--color-ink)",
                  margin: 0,
                }}
              >
                Plan
              </h1>

              {/* List / Map pivot toggle */}
              <div
                style={{
                  display: "inline-flex",
                  background: "#FFFFFF",
                  border: "1px solid var(--color-border)",
                  borderRadius: "8px",
                  padding: "3px",
                }}
              >
                <button
                  type="button"
                  onClick={() => setView("list")}
                  aria-label="List view"
                  title="List view"
                  style={{
                    border: "none",
                    borderRadius: "6px",
                    background: view === "list" ? "var(--color-ink)" : "transparent",
                    color: view === "list" ? "var(--color-parchment)" : "var(--color-muted)",
                    padding: "6px 9px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <ListIcon size={15} strokeWidth={2} />
                </button>
                <button
                  type="button"
                  onClick={() => setView("map")}
                  aria-label="Map view"
                  title="Map view"
                  style={{
                    border: "none",
                    borderRadius: "6px",
                    background: view === "map" ? "var(--color-ink)" : "transparent",
                    color: view === "map" ? "var(--color-parchment)" : "var(--color-muted)",
                    padding: "6px 9px",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <Map size={15} strokeWidth={2} />
                </button>
              </div>
            </div>
          </div>

          {/* Member avatars moved to top-right UserMenu */}
        </div>

        {previewSpot && (
          <SpotPreviewModal
            tripId={tripId}
            previewSpot={previewSpot}
            onClose={() => setPreviewSpot(null)}
            onSpotCreated={(created) => {
              setSpotUrl("");
              setPreviewSpot(null);
              setJustAddedSpot(created);
            }}
          />
        )}

        {showEditTripModal && (
          <EditTripModal trip={trip} onClose={() => setShowEditTripModal(false)} />
        )}
        {showInviteModal && (
          <InviteModal trip={trip} onClose={() => setShowInviteModal(false)} />
        )}

        {showAccommodationModal && (
          <AccommodationModal
            trip={trip}
            onClose={() => setShowAccommodationModal(false)}
            queryClient={queryClient}
          />
        )}

        {view === "map" ? (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              width: "100%",
              display: "flex",
            }}
          >
            <MapView trip={trip} spots={spots} />
          </div>
        ) : (
          <>
            {/* 4-Tab Bar */}
            <div
              style={{
                display: "flex",
                gap: "4px",
                borderBottom: "1.5px solid var(--color-border)",
                margin: "14px 0",
              }}
            >
              {[
                { key: "spots", label: "Spots", count: spots.length },
                { key: "day-plan", label: "Day Plan" },
                { key: "flights", label: "Flights", count: flightsCount },
                { key: "stays", label: "Stays", count: accommodations.length },
              ].map((tab) => {
                const isOn = activeTab === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    style={{
                      background: "none",
                      border: "none",
                      borderBottom: isOn ? "3px solid var(--color-ink)" : "3px solid transparent",
                      padding: "8px 16px",
                      color: isOn ? "var(--color-ink)" : "var(--color-muted)",
                      fontWeight: isOn ? 600 : 400,
                      fontSize: "14px",
                      cursor: "pointer",
                    }}
                  >
                    {tab.label}
                    {tab.count !== undefined && (
                      <>
                        {" "}
                        <span style={{ color: "var(--color-muted)", fontWeight: 400 }}>
                          {tab.count}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === "day-plan" ? (
              <DayPlanTab
                trip={trip}
                spots={spots}
                memberId={members[0]?.id || 1}
              />
            ) : activeTab === "flights" ? (
              <FlightSummary trip={trip} />
            ) : activeTab === "stays" ? (
              <AccommodationSummary
                trip={trip}
                onEdit={() => setShowAccommodationModal(true)}
              />
            ) : (
              <div>
                {/* Quick-add Spot via Google Places search */}
                <div style={{ marginBottom: "12px" }}>
                  <PlaceSearchInput
                    onSelectPlace={(place) => setPreviewSpot(place)}
                    placeholder="Search for a place or address..."
                    biasLat={spots[0]?.latitude ?? accommodations[0]?.latitude ?? 35.6762}
                    biasLng={spots[0]?.longitude ?? accommodations[0]?.longitude ?? 139.6503}
                  />
                </div>

                {/* Categories strip & management */}
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                    marginBottom: "14px",
                  }}
                >
                  {categories.map((cat) => (
                    <span
                      key={cat.id}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "12px",
                        fontWeight: 500,
                        background: "#FFFFFF",
                        border: "1px solid var(--color-border)",
                        color: "var(--color-ink)",
                      }}
                    >
                      <span
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          background: cat.color || "#2B6E6E",
                          flexShrink: 0,
                        }}
                      />
                      {cat.name}
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowManageCategories((v) => !v)}
                    style={{
                      border: "1px solid var(--color-border)",
                      borderRadius: "999px",
                      padding: "4px 12px",
                      fontSize: "12px",
                      fontWeight: 500,
                      background: showManageCategories ? "var(--color-ink)" : "transparent",
                      color: showManageCategories ? "var(--color-parchment)" : "var(--color-muted)",
                      cursor: "pointer",
                    }}
                  >
                    Manage categories
                  </button>
                </div>

                {showManageCategories && (
                  <div
                    style={{
                      border: "1px solid var(--color-border)",
                      borderRadius: "10px",
                      background: "#FFFFFF",
                      padding: "14px 16px",
                      marginBottom: "16px",
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                    }}
                  >
                    <AddCategoryForm tripId={tripId} />
                    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                      {categories.map((cat) => (
                        <div
                          key={cat.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "6px 10px",
                            borderRadius: "6px",
                            background: "var(--color-parchment)",
                            fontSize: "13px",
                          }}
                        >
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                            <span
                              style={{
                                width: "10px",
                                height: "10px",
                                borderRadius: "50%",
                                background: cat.color || "#2B6E6E",
                              }}
                            />
                            {cat.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => deleteCategoryMutation.mutate(cat.id)}
                            disabled={deleteCategoryMutation.isPending}
                            style={{
                              border: "none",
                              background: "none",
                              color: "var(--color-rust)",
                              fontSize: "12px",
                              cursor: "pointer",
                              padding: "2px 6px",
                            }}
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Spots Grid */}
                {spots.length === 0 ? (
                  <div
                    style={{
                      textAlign: "center",
                      padding: "40px 24px",
                      border: "1.5px dashed var(--color-border)",
                      borderRadius: "8px",
                      color: "var(--color-muted)",
                      fontSize: "13.5px",
                    }}
                  >
                    No Spots yet. Search for a place above to add your first Spot.
                  </div>
                ) : (
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(270px, 1fr))",
                      gap: "12px",
                    }}
                  >
                    {spots.map((spot) => (
                      <SpotCard
                        key={spot.id}
                        spot={spot}
                        categories={categories}
                        currentUserId={trip.current_user_id}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
