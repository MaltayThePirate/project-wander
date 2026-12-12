import type { Page } from "@playwright/test";
import { test, expect, seedData } from "../fixtures/auth";

async function installGoogleMapsMock(page: Page) {
  await page.addInitScript(() => {
    class MockMap {
      constructor(_el: HTMLElement, options: Record<string, unknown>) {
        (window as unknown as { __capturedMapOptions?: Record<string, unknown> }).__capturedMapOptions =
          options;
      }
      addListener() {}
      getCenter() {
        return { lat: () => 35.6762, lng: () => 139.6503 };
      }
      panTo() {}
      fitBounds() {}
      setOptions() {}
      getBounds() {
        return null;
      }
      getZoom() {
        return 13;
      }
      setZoom() {}
    }
    class MockOverlayView {
      setMap() {}
      getProjection() {
        return {
          fromLatLngToContainerPixel: () => ({ x: 0, y: 0 }),
        };
      }
    }
    const capturedMarkers: Array<Record<string, unknown>> = [];
    (window as unknown as { __capturedMarkers: Array<Record<string, unknown>> }).__capturedMarkers =
      capturedMarkers;

    (window as unknown as { google: unknown }).google = {
      maps: {
        Map: MockMap,
        OverlayView: MockOverlayView,
        Marker: class {
          opts: Record<string, unknown>;
          listeners: Record<string, Array<() => void>> = {};
          constructor(opts: Record<string, unknown>) {
            this.opts = opts;
            const entry = Object.assign(opts, {
              __trigger: (event: string) => {
                (this.listeners[event] || []).forEach((fn) => fn());
              },
            });
            capturedMarkers.push(entry);
          }
          setIcon(icon: unknown) {
            this.opts.icon = icon;
          }
          setMap() {}
          addListener(event: string, fn: () => void) {
            if (!this.listeners[event]) this.listeners[event] = [];
            this.listeners[event].push(fn);
          }
          getPosition() {
            return { lat: () => 35.6762, lng: () => 139.6503 };
          }
        },
        Size: class {
          width: number;
          height: number;
          constructor(w: number, h: number) {
            this.width = w;
            this.height = h;
          }
        },
        Point: class {
          x: number;
          y: number;
          constructor(x: number, y: number) {
            this.x = x;
            this.y = y;
          }
        },
        SymbolPath: { CIRCLE: 0 },
        LatLngBounds: class {
          extend() {}
          isEmpty() {
            return true;
          }
        },
        ControlPosition: {},
        event: { addListener: () => {} },
        places: {
          AutocompleteService: class {
            getPlacePredictions() {}
          },
          AutocompleteSessionToken: class {},
          PlacesService: class {},
        },
      },
    };
  });
}

async function getCapturedSvgMarkers(page: Page) {
  return page.evaluate(() => {
    const all =
      (
        window as unknown as {
          __capturedMarkers?: Array<{
            title?: string;
            zIndex?: number;
            icon?: { url?: string };
          }>;
        }
      ).__capturedMarkers || [];
    return all
      .filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"))
      .map((m) => ({
        title: m.title,
        zIndex: m.zIndex,
        svg: decodeURIComponent(
          m.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", "")
        ),
      }));
  });
}

test.describe("Map View and Day Plan assignment", () => {
  test("lands directly on the full-viewport Unified Map Workspace with 4 sidebar tabs and no List/Map toggle", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Adventure",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [{ name: "Senso-ji Temple", category_names: ["Culture"] }],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Lands directly on Map Workspace with no List/Map toggle
    await expect(page.getByTestId("map-canvas")).toBeVisible();
    await expect(page.getByRole("button", { name: "List view" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Map view" })).toHaveCount(0);

    // 4-tab sidebar: Spots, Stays, Plans, Flights
    const tabNav = page.getByTestId("workspace-sidebar-tabs");
    await expect(tabNav.getByRole("button", { name: /^Spots/i })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: /^Stays/i })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: /^Plans/i })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: /^Flights/i })).toBeVisible();

    // Spots tab is active by default
    await expect(page.getByPlaceholder("Search for a place or address...")).toBeVisible();
    await expect(page.getByRole("button", { name: "All Days" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Day 1" })).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();

    // Switching tabs keeps map visible
    await tabNav.getByRole("button", { name: /^Stays/i }).click();
    await expect(page.getByTestId("map-canvas")).toBeVisible();

    await tabNav.getByRole("button", { name: /^Plans/i }).click();
    await expect(page.getByTestId("map-canvas")).toBeVisible();

    await tabNav.getByRole("button", { name: /^Flights/i }).click();
    await expect(page.getByTestId("map-canvas")).toBeVisible();

    await tabNav.getByRole("button", { name: /^Spots/i }).click();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();
    await expect(page.getByTestId("map-canvas")).toBeVisible();
  });

  test("filters Spots by Category in Map View", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Kyoto Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Fushimi Inari", category_names: ["Sightseeing"] },
            { name: "Nishiki Market", category_names: ["Food"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    await expect(page.getByText("Fushimi Inari")).toBeVisible();
    await expect(page.getByText("Nishiki Market")).toBeVisible();

    // Filter by Food
    await page.getByRole("button", { name: "Food", exact: true }).click();
    await expect(page.getByText("Nishiki Market")).toBeVisible();
    await expect(page.getByText("Fushimi Inari")).not.toBeVisible();

    // Clear filter
    await page.getByRole("button", { name: "Food", exact: true }).click();
    await expect(page.getByText("Fushimi Inari")).toBeVisible();
    await expect(page.getByText("Nishiki Market")).toBeVisible();
  });

  test("emphasizes matching Spot pins and dims non-matching Spot pins on the map when filtering by Category", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Kyoto Category Sync",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Fushimi Inari", category_names: ["Sightseeing"], latitude: 34.9671, longitude: 135.7727 },
            { name: "Nishiki Market", category_names: ["Food"], latitude: 35.005, longitude: 135.7649 },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    const panel = page.getByTestId("master-spots-panel");
    await expect(panel.getByText("Fushimi Inari", { exact: true })).toBeVisible();
    await expect(panel.getByText("Nishiki Market", { exact: true })).toBeVisible();

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length, { timeout: 10000 })
      .toBeGreaterThanOrEqual(2);

    // Filter by Food
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: unknown[] }).__capturedMarkers.length = 0;
    });
    await panel.getByTestId("panel-category-filters").getByRole("button", { name: "Food", exact: true }).click();

    // Sidebar list is filtered
    await expect(panel.getByText("Nishiki Market", { exact: true })).toBeVisible();
    await expect(panel.getByText("Fushimi Inari", { exact: true })).not.toBeVisible();

    // Map keeps both pins: Nishiki Market emphasized, Fushimi Inari dimmed
    await expect
      .poll(
        async () => {
          const ms = await getCapturedSvgMarkers(page);
          const fushimi = [...ms].reverse().find((m) => m.title === "Fushimi Inari");
          return Boolean(fushimi && fushimi.svg.includes('fill="#94A3B8"'));
        },
        { timeout: 10000 }
      )
      .toBe(true);

    const markers = await getCapturedSvgMarkers(page);
    const matchingPin = [...markers].reverse().find((m) => m.title === "Nishiki Market");
    const dimmedPin = [...markers].reverse().find((m) => m.title === "Fushimi Inari");

    expect(matchingPin).toBeDefined();
    expect(dimmedPin).toBeDefined();
    expect(matchingPin!.svg).not.toContain('fill="#94A3B8"');
    expect(dimmedPin!.svg).toContain('fill="#94A3B8"');
    expect(matchingPin!.zIndex).toBeGreaterThan(dimmedPin!.zIndex);
  });

  test("assigns and unassigns a Spot to a Day Plan across dates and persists across reloads", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Osaka Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [{ name: "Osaka Castle", category_names: ["Sightseeing"] }],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Select the spot in the list first, then select Day 2 in the date strip
    await page.getByText("Osaka Castle").first().click();
    await page.getByRole("button", { name: /Day 2 Jun/i }).click();

    // Assign to day plan for Jun 2
    const addButton = page.getByRole("button", { name: /Add to my plan for/i });
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(
      page.getByRole("button", { name: /Remove from my plan for/i })
    ).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await page.getByText("Osaka Castle").first().click();
    await page.getByRole("button", { name: /Day 2 Jun/i }).click();

    const removeButton = page.getByRole("button", {
      name: /Remove from my plan for/i,
    });
    await expect(removeButton).toBeVisible();

    // Unassign from day plan
    await removeButton.click();
    await expect(
      page.getByRole("button", { name: /Add to my plan for/i })
    ).toBeVisible();

    // Reload and verify unassignment persisted
    await page.reload();
    await page.getByText("Osaka Castle").first().click();
    await page.getByRole("button", { name: /Day 2 Jun/i }).click();
    await expect(
      page.getByRole("button", { name: /Add to my plan for/i })
    ).toBeVisible();
  });

  test("selects an active Accommodation in Map View when multiple Accommodations overlap on a date", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Stays",
          start_date: "2026-06-01",
          end_date: "2026-06-05",
          member_emails: [authedMember.email],
          accommodations: [
            {
              name: "Shinjuku Hotel",
              start_date: "2026-06-01",
              end_date: "2026-06-03",
            },
            {
              name: "Shibuya Ryokan",
              start_date: "2026-06-02",
              end_date: "2026-06-04",
            },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Select Jun 2 where both accommodations overlap
    await page.getByRole("button", { name: /Day 2 Jun/i }).click();

    await expect(
      page.getByText(/2 stays overlap\. Choose the active one:/i)
    ).toBeVisible();

    const ryokanBtn = page.getByRole("button", { name: "Shibuya Ryokan", exact: true });
    await expect(ryokanBtn).toBeVisible();
    await ryokanBtn.click();

    // Verify Shibuya Ryokan button is now active (font-weight 600 / selected border)
    await expect(ryokanBtn).toHaveCSS("font-weight", "600");
  });

  test("renders full-screen map with docked full-height Spots side panel", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Fullscreen",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Senso-ji Temple", category_names: ["Culture"] },
            { name: "Tsukiji Market", category_names: ["Food"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    const panel = page.getByTestId("master-spots-panel");
    const mapCanvas = page.getByTestId("map-canvas");

    await expect(panel).toBeVisible();
    await expect(mapCanvas).toBeVisible();
    await expect(panel.getByText("Senso-ji Temple")).toBeVisible();
    await expect(panel.getByText("Tsukiji Market")).toBeVisible();

    const viewport = page.viewportSize()!;
    const panelBox = (await panel.boundingBox())!;
    const mapBox = (await mapCanvas.boundingBox())!;

    // Panel and map are docked side-by-side at equal full height
    expect(panelBox.height).toBeGreaterThanOrEqual(400);
    expect(Math.abs(panelBox.height - mapBox.height)).toBeLessThanOrEqual(2);
    expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(mapBox.x + 2);

    // Combined width spans the full viewport width (accounting for the 4px resize handle)
    expect(panelBox.width + mapBox.width).toBeGreaterThanOrEqual(
      viewport.width - 6
    );
  });

  test("collapses and expands the Spots side panel to reveal full-screen map", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Collapsible",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Senso-ji Temple", category_names: ["Culture"] },
            { name: "Tsukiji Market", category_names: ["Food"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    const panel = page.getByTestId("master-spots-panel");
    const mapCanvas = page.getByTestId("map-canvas");

    await expect(panel).toBeVisible();
    await expect(mapCanvas).toBeVisible();
    const mapBoxBefore = (await mapCanvas.boundingBox())!;

    // Collapse the side panel
    await page.getByRole("button", { name: "Collapse panel" }).click();

    await expect(panel).not.toBeVisible();
    const mapBoxAfterCollapse = (await mapCanvas.boundingBox())!;
    expect(mapBoxAfterCollapse.width).toBeGreaterThan(mapBoxBefore.width);

    // Expand the side panel back open
    await page.getByRole("button", { name: "Expand panel" }).click();

    await expect(panel).toBeVisible();
    await expect(panel.getByText("Senso-ji Temple")).toBeVisible();
  });

  test("resizes Spots side panel width within min/max bounds via drag handle", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Resizable",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [{ name: "Senso-ji Temple", category_names: ["Culture"] }],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    const panel = page.getByTestId("master-spots-panel");
    const handle = page.getByTestId("panel-resize-handle");

    await expect(panel).toBeVisible();
    await expect(handle).toBeVisible();

    const initialBox = (await panel.boundingBox())!;
    const handleBox = (await handle.boundingBox())!;
    const startX = handleBox.x + handleBox.width / 2;
    const startY = handleBox.y + handleBox.height / 2;

    // Drag right by 100px
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 100, startY);
    await page.mouse.up();

    const widenedBox = (await panel.boundingBox())!;
    expect(widenedBox.width).toBeGreaterThanOrEqual(initialBox.width + 90);
    expect(widenedBox.width).toBeLessThanOrEqual(initialBox.width + 110);

    // Drag far right -> clamped to max 600px
    const widenedHandleBox = (await handle.boundingBox())!;
    const midX = widenedHandleBox.x + widenedHandleBox.width / 2;
    await page.mouse.move(midX, startY);
    await page.mouse.down();
    await page.mouse.move(midX + 500, startY);
    await page.mouse.up();

    const maxBox = (await panel.boundingBox())!;
    expect(maxBox.width).toBeLessThanOrEqual(600);
    expect(maxBox.width).toBeGreaterThanOrEqual(590);

    // Drag far left -> clamped to min 240px
    const maxHandleBox = (await handle.boundingBox())!;
    const farX = maxHandleBox.x + maxHandleBox.width / 2;
    await page.mouse.move(farX, startY);
    await page.mouse.down();
    await page.mouse.move(farX - 600, startY);
    await page.mouse.up();

    const minBox = (await panel.boundingBox())!;
    expect(minBox.width).toBeGreaterThanOrEqual(240);
    expect(minBox.width).toBeLessThanOrEqual(250);
  });

  test("toggles Master Spots between Group by Category and Group by Day with Unassigned and Ideas", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Grouping",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Senso-ji Temple", category_names: ["Culture"], latitude: 35.7148, longitude: 139.7967 },
            { name: "Unscheduled Ramen", category_names: ["Food"], latitude: 35.6895, longitude: 139.6917 },
            { name: "Maybe Kyoto?", latitude: null, longitude: null },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Senso-ji Temple"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    // Simulate an unlocated "Idea" spot (spots.location is NOT NULL in DB)
    await page.route(`**/trips/${tripId}/spots`, async (route) => {
      const response = await route.fetch();
      const spots = await response.json();
      const patched = Array.isArray(spots)
        ? spots.map((s: { name: string }) =>
            s.name === "Maybe Kyoto?" ? { ...s, latitude: null, longitude: null } : s
          )
        : spots;
      await route.fulfill({ response, json: patched });
    });

    await page.goto(`/trips/${tripId}`);

    const panel = page.getByTestId("master-spots-panel");
    await expect(panel).toBeVisible();

    // Default: Group by Category
    await expect(panel.getByRole("button", { name: "Category", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByText("Culture").first()).toBeVisible();
    await expect(panel.getByText("Food").first()).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas")).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas").getByText("Maybe Kyoto?")).toBeVisible();

    // Switch to Group by Day
    await panel.getByRole("button", { name: "Day", exact: true }).click();
    await expect(panel.getByRole("button", { name: "Day", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByTestId("spot-group-day-2026-06-01")).toBeVisible();
    await expect(panel.getByTestId("spot-group-day-2026-06-01").getByText("Senso-ji Temple")).toBeVisible();
    await expect(panel.getByTestId("spot-group-day-unassigned")).toBeVisible();
    await expect(panel.getByTestId("spot-group-day-unassigned").getByText("Unscheduled Ramen")).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas")).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas").getByText("Maybe Kyoto?")).toBeVisible();
  });

  test("mounts Google Maps with muted, low-clutter custom map style", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Styled Map Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [{ name: "Senso-ji Temple", category_names: ["Culture"] }],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await expect(page.getByTestId("master-spots-panel")).toBeVisible();

    const mapOptions = await page.evaluate(
      () => (window as unknown as { __capturedMapOptions?: { styles?: Array<{ featureType?: string; elementType?: string; stylers?: Array<Record<string, unknown>> }> } }).__capturedMapOptions
    );

    expect(mapOptions).toBeDefined();
    expect(Array.isArray(mapOptions?.styles)).toBe(true);

    const styles = mapOptions!.styles!;
    const hasStyler = (
      featureType: string,
      elementType: string | undefined,
      key: string,
      value: unknown
    ) =>
      styles.some(
        (rule) =>
          rule.featureType === featureType &&
          (elementType === undefined || rule.elementType === elementType) &&
          rule.stylers?.some((s) => s[key] === value)
      );

    // Base land #EFEFE9
    expect(hasStyler("landscape", "geometry", "color", "#EFEFE9")).toBe(true);
    // Parks #D4E4D1
    expect(hasStyler("poi.park", "geometry", "color", "#D4E4D1")).toBe(true);
    // Water #C5D9E8
    expect(hasStyler("water", "geometry", "color", "#C5D9E8")).toBe(true);
    // Clean white arterial roads #FFFFFF / #D0D0C8
    expect(hasStyler("road.arterial", "geometry.fill", "color", "#FFFFFF")).toBe(true);
    expect(hasStyler("road.arterial", "geometry.stroke", "color", "#D0D0C8")).toBe(true);
    // Non-park POIs hidden
    expect(hasStyler("poi", undefined, "visibility", "off")).toBe(true);
  });

  test("renders solid high-contrast Spot pins with Category and default colors", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Solid Pins Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Sushi Dai",
              category_names: ["Food"],
              latitude: 35.6655,
              longitude: 139.7704,
            },
            {
              name: "Senso-ji",
              category_names: ["Sightseeing"],
              latitude: 35.7148,
              longitude: 139.7967,
            },
            {
              name: "Hidden Alley",
              category_names: [],
              latitude: 35.6895,
              longitude: 139.6917,
            },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await expect(page.getByTestId("master-spots-panel")).toBeVisible();

    await expect
      .poll(async () => {
        const markers = await page.evaluate(() => {
          return (
            (
              window as unknown as {
                __capturedMarkers?: Array<{
                  icon?: { url?: string; fillColor?: string };
                }>;
              }
            ).__capturedMarkers || []
          );
        });
        return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml")).length;
      })
      .toBeGreaterThanOrEqual(3);

    const markers = await page.evaluate(() => {
      return (
        window as unknown as {
          __capturedMarkers?: Array<{
            icon?: { url?: string; fillColor?: string };
          }>;
        }
      ).__capturedMarkers || [];
    });

    const spotMarkers = markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"));

    const decodedSvgs = spotMarkers.map((m) =>
      decodeURIComponent(m.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", ""))
    );

    for (const svg of decodedSvgs) {
      // Must not use old white-inner-circle fill
      expect(svg).not.toContain("#FAF7F1");
      // Must have crisp white outer border, drop shadow, and legible white foreground glyph
      expect(svg).toContain('stroke="#FFFFFF"');
      expect(svg).toContain("feDropShadow");
      expect(svg).toContain('fill="#FFFFFF"');
    }

    // Extract the solid pin fill colors (first circle fill)
    const pinFills = decodedSvgs.map((svg) => {
      const match = svg.match(/<circle[^>]*fill="(#[0-9A-Fa-f]{6})"/);
      return match?.[1];
    });
    // Default high-contrast color for uncategorized spot
    expect(pinFills).toContain("#2B6E6E");
    expect(new Set(pinFills).size).toBeGreaterThanOrEqual(1);
  });

  test("renders distinct active/selected and hovered Spot pin states with halo, dark border, and higher zIndex", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Pin States Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Meiji Shrine",
              category_names: ["Culture"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
            {
              name: "Shibuya Sky",
              category_names: ["Sightseeing"],
              latitude: 35.6584,
              longitude: 139.7022,
            },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const markers =
            (
              window as unknown as {
                __capturedMarkers?: Array<{ icon?: { url?: string } }>;
              }
            ).__capturedMarkers || [];
          return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml")).length;
        });
      })
      .toBeGreaterThanOrEqual(2);

    // Clear captured markers, then hover "Meiji Shrine" in the Spots list
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByText("Meiji Shrine").first().hover();

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const markers =
            (
              window as unknown as {
                __capturedMarkers?: Array<{ icon?: { url?: string }; zIndex?: number }>;
              }
            ).__capturedMarkers || [];
          return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml")).length;
        });
      })
      .toBeGreaterThanOrEqual(2);

    const hoveredMarkers = await page.evaluate(() => {
      const markers =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              icon?: { url?: string; scaledSize?: { width: number } };
              zIndex?: number;
            }>;
          }
        ).__capturedMarkers || [];
      return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"));
    });

    const hoveredPin = hoveredMarkers.find((m) => m.zIndex === 150);
    expect(hoveredPin).toBeDefined();
    const hoveredSvg = decodeURIComponent(
      hoveredPin!.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", "")
    );
    expect(hoveredSvg).toContain('stroke="#0F172A"');
    expect(hoveredSvg).toContain('data-pin-halo="true"');

    // Clear captured markers, then click "Shibuya Sky" to select it
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByText("Shibuya Sky").first().click();

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const markers =
            (
              window as unknown as {
                __capturedMarkers?: Array<{ icon?: { url?: string }; zIndex?: number }>;
              }
            ).__capturedMarkers || [];
          return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml")).length;
        });
      })
      .toBeGreaterThanOrEqual(2);

    const selectedMarkers = await page.evaluate(() => {
      const markers =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              icon?: { url?: string; scaledSize?: { width: number } };
              zIndex?: number;
            }>;
          }
        ).__capturedMarkers || [];
      return markers.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"));
    });

    const selectedPin = selectedMarkers.find((m) => m.zIndex === 200);
    expect(selectedPin).toBeDefined();
    const selectedSvg = decodeURIComponent(
      selectedPin!.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", "")
    );
    expect(selectedSvg).toContain('stroke="#0F172A"');
    expect(selectedSvg).toContain('data-pin-halo="true"');
    // Selected pin should be larger than default pin (zIndex 10)
    const defaultPin = selectedMarkers.find((m) => m.zIndex === 10);
    expect(defaultPin).toBeDefined();
    expect(selectedPin!.icon!.scaledSize!.width).toBeGreaterThan(
      defaultPin!.icon!.scaledSize!.width
    );
  });

  test("renders day-filtered (greyed-out) Spot pins with #94A3B8 fill, crisp #FFFFFF border, and sufficient opacity", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Day Filter Pins Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Day 1 Spot",
              category_names: ["Culture"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
            {
              name: "Day 2 Spot",
              category_names: ["Food"],
              latitude: 35.6584,
              longitude: 139.7022,
            },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Day 1 Spot"] },
            { date: "2026-06-02", spot_names: ["Day 2 Spot"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Switch to Day 1 (Day 2 Spot is already seeded on Day 2, and unselected)
    await page.getByRole("button", { name: /Day 1 Jun/i }).click();
    await expect(page.getByRole("button", { name: /Day 1 Jun/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const markers =
            (
              window as unknown as {
                __capturedMarkers?: Array<{ icon?: { url?: string } }>;
              }
            ).__capturedMarkers || [];
          return markers
            .filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"))
            .map((m) =>
              decodeURIComponent(m.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", ""))
            )
            .some((svg) => svg.includes('fill="#94A3B8"'));
        });
      })
      .toBe(true);

    const markers = await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{ icon?: { url?: string } }>;
          }
        ).__capturedMarkers || [];
      return all.filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"));
    });

    const decodedSvgs = markers.map((m) =>
      decodeURIComponent(m.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", ""))
    );

    const greyedPinSvg = decodedSvgs.find((svg) => svg.includes('fill="#94A3B8"'));
    expect(greyedPinSvg).toBeDefined();
    expect(greyedPinSvg).toContain('stroke="#FFFFFF"');
    const opacityMatch = greyedPinSvg!.match(/<g opacity="([0-9.]+)"/);
    expect(opacityMatch).not.toBeNull();
    expect(Number(opacityMatch![1])).toBeGreaterThanOrEqual(0.75);
  });

  test("greys out all Spot pins (including unplanned spots) when a Day with no planned spots is selected", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Empty Day Filter Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-04",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Day 2 Spot",
              category_names: ["Culture"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
            {
              name: "Unplanned Spot",
              category_names: ["Food"],
              latitude: 35.6584,
              longitude: 139.7022,
            },
          ],
          day_plans: [
            { date: "2026-06-02", spot_names: ["Day 2 Spot"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Select Day 4 (no spots on Day 4's plan)
    await page.getByRole("button", { name: /Day 4 Jun/i }).click();
    await expect(page.getByText("No spots match the current filter.")).toBeVisible();

    const activeMarkers = await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{ map?: unknown; title?: string; icon?: { url?: string } }>;
          }
        ).__capturedMarkers || [];
      return all
        .filter((m) => m.icon?.url?.startsWith("data:image/svg+xml"))
        .slice(-2)
        .map((m) => ({
          title: m.title,
          svg: decodeURIComponent(
            m.icon!.url!.replace("data:image/svg+xml;charset=UTF-8,", "")
          ),
        }));
    });

    expect(activeMarkers.length).toBe(2);
    for (const marker of activeMarkers) {
      expect(marker.svg, `Expected "${marker.title}" to be greyed out`).toContain('fill="#94A3B8"');
    }
  });

  test("renders Accommodation pins with indigo fill (#6366F1 / #4F46E5) and crisp #FFFFFF stroke", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Accommodation Pin Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          accommodations: [
            {
              name: "Park Hyatt Tokyo",
              start_date: "2026-06-01",
              end_date: "2026-06-03",
              latitude: 35.6855,
              longitude: 139.6909,
            },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await expect(page.getByTestId("master-spots-panel")).toBeVisible();

    await expect
      .poll(async () => {
        return page.evaluate(() => {
          const markers =
            (
              window as unknown as {
                __capturedMarkers?: Array<{
                  icon?: { fillColor?: string; strokeColor?: string };
                }>;
              }
            ).__capturedMarkers || [];
          return markers.some(
            (m) =>
              m.icon?.fillColor === "#6366F1" || m.icon?.fillColor === "#4F46E5"
          );
        });
      })
      .toBe(true);

    const accomPin = await page.evaluate(() => {
      const markers =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              icon?: { fillColor?: string; strokeColor?: string; path?: string };
            }>;
          }
        ).__capturedMarkers || [];
      return markers.find(
        (m) =>
          m.icon?.fillColor === "#6366F1" || m.icon?.fillColor === "#4F46E5"
      );
    });
    expect(accomPin).toBeDefined();
    expect(accomPin!.icon!.strokeColor).toBe("#FFFFFF");
  });

  test("defaults to Show all days and renders 1-based day-number badges on single-day Spot pins while leaving unassigned Spots unbadged", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "All Days Badges Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Day 1 Shrine",
              category_names: ["Culture"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
            {
              name: "Day 3 Ramen",
              category_names: ["Food"],
              latitude: 35.6584,
              longitude: 139.7022,
            },
            {
              name: "Unassigned Park",
              category_names: ["Sightseeing"],
              latitude: 35.7148,
              longitude: 139.7967,
            },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Day 1 Shrine"] },
            { date: "2026-06-03", spot_names: ["Day 3 Ramen"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Map view initializes to "All Days" by default
    await expect(page.getByRole("button", { name: "All Days" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Wait for markers with day badges to be rendered after day plans load
    await expect
      .poll(async () => {
        const markers = await getCapturedSvgMarkers(page);
        return markers.some((m) => m.svg.includes('data-day-badge="1"'));
      })
      .toBe(true);

    const latestMarkers = (await getCapturedSvgMarkers(page)).slice(-3);
    expect(latestMarkers.length).toBe(3);

    const day1Pin = latestMarkers.find((m) => m.title === "Day 1 Shrine");
    const day3Pin = latestMarkers.find((m) => m.title === "Day 3 Ramen");
    const unassignedPin = latestMarkers.find((m) => m.title === "Unassigned Park");

    expect(day1Pin).toBeDefined();
    expect(day1Pin!.svg).toContain('data-day-badge="1"');
    expect(day1Pin!.svg).toMatch(/>1<\/text>/);

    expect(day3Pin).toBeDefined();
    expect(day3Pin!.svg).toContain('data-day-badge="3"');
    expect(day3Pin!.svg).toMatch(/>3<\/text>/);

    expect(unassignedPin).toBeDefined();
    expect(unassignedPin!.svg).not.toContain("data-day-badge");
  });

  test("renders multi-day icon badge, hover Day Chips Footer (with single-day focus highlight and unassigned state), and assigned days in Spot popover", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Multi-Day Badges Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Shibuya Crossing",
              category_names: ["Sightseeing"],
              address: "Shibuya City, Tokyo",
              latitude: 35.6595,
              longitude: 139.7004,
            },
            {
              name: "Unassigned Cafe",
              category_names: ["Food"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Shibuya Crossing"] },
            { date: "2026-06-03", spot_names: ["Shibuya Crossing"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    // Wait for multi-day badge to render on Shibuya Crossing
    await expect
      .poll(async () => {
        const markers = await getCapturedSvgMarkers(page);
        return markers.some((m) => m.svg.includes('data-day-badge="multiple"'));
      })
      .toBe(true);

    const latestMarkers = (await getCapturedSvgMarkers(page)).slice(-2);
    const multiDayPin = latestMarkers.find((m) => m.title === "Shibuya Crossing");
    expect(multiDayPin).toBeDefined();
    expect(multiDayPin!.svg).toContain('data-day-badge="multiple"');
    // Must render an icon, not a list of numbers
    expect(multiDayPin!.svg).not.toContain("<text");

    // Hover multi-day Spot pin -> shows existing hover info + Day Chips Footer
    await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              title?: string;
              __trigger?: (event: string) => void;
            }>;
          }
        ).__capturedMarkers || [];
      const marker = [...all].reverse().find((m) => m.title === "Shibuya Crossing");
      marker?.__trigger?.("mouseover");
    });

    const hoverCard = page.getByTestId("spot-hover-card");
    await expect(hoverCard).toBeVisible();
    await expect(hoverCard.getByText("Shibuya Crossing")).toBeVisible();
    await expect(hoverCard.getByText("Sightseeing")).toBeVisible();
    await expect(hoverCard.getByText("Shibuya City, Tokyo")).toBeVisible();
    await expect(hoverCard.getByText("Day 1 · Jun 1")).toBeVisible();
    await expect(hoverCard.getByText("Day 3 · Jun 3")).toBeVisible();

    // Hover unassigned Spot pin -> shows "Not assigned to a day"
    await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              title?: string;
              __trigger?: (event: string) => void;
            }>;
          }
        ).__capturedMarkers || [];
      const marker = [...all].reverse().find((m) => m.title === "Unassigned Cafe");
      marker?.__trigger?.("mouseover");
    });

    await expect(hoverCard.getByText("Unassigned Cafe")).toBeVisible();
    await expect(hoverCard.getByText("Not assigned to a day")).toBeVisible();

    // Switch to Day 1 focus mode -> hovering multi-day Spot lists all assigned days with Day 1 highlighted
    await page.getByRole("button", { name: /Day 1 Jun/i }).click();
    await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              title?: string;
              __trigger?: (event: string) => void;
            }>;
          }
        ).__capturedMarkers || [];
      const marker = [...all].reverse().find((m) => m.title === "Shibuya Crossing");
      marker?.__trigger?.("mouseover");
    });

    await expect(hoverCard.getByText("Day 1 · Jun 1")).toBeVisible();
    await expect(hoverCard.getByText("Day 3 · Jun 3")).toBeVisible();
    await expect(hoverCard.getByText("Day 1 · Jun 1")).toHaveAttribute(
      "data-focused-day",
      "true"
    );
    await expect(hoverCard.getByText("Day 3 · Jun 3")).toHaveAttribute(
      "data-focused-day",
      "false"
    );

    // Click multi-day Spot pin -> Spot detail popover shows assigned days
    await page.evaluate(() => {
      const all =
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              title?: string;
              __trigger?: (event: string) => void;
            }>;
          }
        ).__capturedMarkers || [];
      const marker = [...all].reverse().find((m) => m.title === "Shibuya Crossing");
      marker?.__trigger?.("click");
    });

    const popover = page.getByTestId("spot-detail-popover");
    await expect(popover).toBeVisible();
    await expect(popover.getByText("Day 1 · Jun 1")).toBeVisible();
    await expect(popover.getByText("Day 3 · Jun 3")).toBeVisible();
  });

  test("highlights on-day single-day and multi-day Spots, dims off-day and unassigned Spots, and restores full contrast and badges on All Days", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Single Day Focus Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Day 1 Temple",
              category_names: ["Culture"],
              latitude: 35.7148,
              longitude: 139.7967,
            },
            {
              name: "Shibuya Hub",
              category_names: ["Sightseeing"],
              latitude: 35.6595,
              longitude: 139.7004,
            },
            {
              name: "Ginza Walk",
              category_names: ["Shopping"],
              latitude: 35.6717,
              longitude: 139.7649,
            },
            {
              name: "Unassigned Cafe",
              category_names: ["Food"],
              latitude: 35.6764,
              longitude: 139.6993,
            },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Day 1 Temple", "Shibuya Hub"] },
            { date: "2026-06-02", spot_names: ["Ginza Walk"] },
            { date: "2026-06-03", spot_names: ["Shibuya Hub", "Ginza Walk"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    await expect(page.getByRole("button", { name: "All Days" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    // Wait for day plans to load and badges to render
    await expect
      .poll(async () => {
        const markers = await getCapturedSvgMarkers(page);
        return (
          markers.some((m) => m.title === "Day 1 Temple" && m.svg.includes('data-day-badge="1"')) &&
          markers.some(
            (m) => m.title === "Shibuya Hub" && m.svg.includes('data-day-badge="multiple"')
          )
        );
      })
      .toBe(true);

    const getLatestByTitle = async () => {
      const latest = (await getCapturedSvgMarkers(page)).slice(-4);
      expect(latest.length).toBe(4);
      return Object.fromEntries(latest.map((m) => [m.title!, m]));
    };

    const expectHighlighted = (marker: { title?: string; svg: string; zIndex?: number }) => {
      expect(marker.svg, `Expected "${marker.title}" to be full contrast`).not.toContain(
        'fill="#94A3B8"'
      );
      expect(marker.svg, `Expected "${marker.title}" opacity 1`).toContain('<g opacity="1"');
    };

    const expectDimmed = (marker: { title?: string; svg: string; zIndex?: number }) => {
      expect(marker.svg, `Expected "${marker.title}" to be greyed out`).toContain(
        'fill="#94A3B8"'
      );
      expect(marker.svg, `Expected "${marker.title}" dimmed opacity`).toContain(
        '<g opacity="0.85"'
      );
    };

    // Select Day 1 -> Day 1 Temple (single-day) & Shibuya Hub (multi-day on Day 1) highlighted;
    // Ginza Walk (multi-day off-day) & Unassigned Cafe dimmed
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByRole("button", { name: /Day 1 Jun/i }).click();
    await expect(page.getByRole("button", { name: /Day 1 Jun/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length)
      .toBeGreaterThanOrEqual(4);

    const day1Pins = await getLatestByTitle();
    expectHighlighted(day1Pins["Day 1 Temple"]);
    expectHighlighted(day1Pins["Shibuya Hub"]);
    expectDimmed(day1Pins["Ginza Walk"]);
    expectDimmed(day1Pins["Unassigned Cafe"]);
    expect(day1Pins["Day 1 Temple"].zIndex!).toBeGreaterThan(day1Pins["Ginza Walk"].zIndex!);

    // Select Day 2 -> Ginza Walk (multi-day on Day 2) highlighted; all others dimmed
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByRole("button", { name: /Day 2 Jun/i }).click();
    await expect(page.getByRole("button", { name: /Day 2 Jun/i })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length)
      .toBeGreaterThanOrEqual(4);

    const day2Pins = await getLatestByTitle();
    expectHighlighted(day2Pins["Ginza Walk"]);
    expectDimmed(day2Pins["Day 1 Temple"]);
    expectDimmed(day2Pins["Shibuya Hub"]);
    expectDimmed(day2Pins["Unassigned Cafe"]);

    // Switch back to "All Days" -> restores full contrast and day badges for all Spots
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByRole("button", { name: "All Days" }).click();
    await expect(page.getByRole("button", { name: "All Days" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length)
      .toBeGreaterThanOrEqual(4);

    const allDaysPins = await getLatestByTitle();
    expectHighlighted(allDaysPins["Day 1 Temple"]);
    expectHighlighted(allDaysPins["Shibuya Hub"]);
    expectHighlighted(allDaysPins["Ginza Walk"]);
    expectHighlighted(allDaysPins["Unassigned Cafe"]);

    expect(allDaysPins["Day 1 Temple"].svg).toContain('data-day-badge="1"');
    expect(allDaysPins["Shibuya Hub"].svg).toContain('data-day-badge="multiple"');
    expect(allDaysPins["Ginza Walk"].svg).toContain('data-day-badge="multiple"');
    expect(allDaysPins["Unassigned Cafe"].svg).not.toContain("data-day-badge");
  });
});
