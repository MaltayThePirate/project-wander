import { test, expect, seedData } from "../fixtures/auth";

test.describe("Map View and Day Plan assignment", () => {
  test("switches between List view and Map View on a Trip page", async ({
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
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();

    // Switch to Map View
    await page.getByRole("button", { name: "Map view" }).click();
    await expect(page.getByRole("button", { name: "All Days" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Day 1" })).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();

    // Switch back to List View
    await page.getByRole("button", { name: "List view" }).click();
    await expect(
      page.getByPlaceholder("Paste a Google or Apple Maps link")
    ).toBeVisible();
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
    await page.getByRole("button", { name: "Map view" }).click();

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
    await page.getByRole("button", { name: "Map view" }).click();

    // Select Day 2 in the date strip
    await page.getByRole("button", { name: "Day 2", exact: true }).click();

    // Select the spot in the list
    await page.getByText("Osaka Castle").first().click();

    // Assign to day plan for Jun 2
    const addButton = page.getByRole("button", { name: /Add to my plan for/i });
    await expect(addButton).toBeVisible();
    await addButton.click();

    await expect(
      page.getByRole("button", { name: /Remove from my plan for/i })
    ).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await page.getByRole("button", { name: "Map view" }).click();
    await page.getByRole("button", { name: "Day 2", exact: true }).click();
    await page.getByText("Osaka Castle").first().click();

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
    await page.getByRole("button", { name: "Map view" }).click();
    await page.getByRole("button", { name: "Day 2", exact: true }).click();
    await page.getByText("Osaka Castle").first().click();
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
    await page.getByRole("button", { name: "Map view" }).click();

    // Select Jun 2 where both accommodations overlap
    await page.getByRole("button", { name: "Day 2", exact: true }).click();

    await expect(
      page.getByText(/2 stays overlap\. Choose the active one:/i)
    ).toBeVisible();

    const ryokanBtn = page.getByRole("button", { name: /Shibuya Ryokan/i });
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
    await page.getByRole("button", { name: "Map view" }).click();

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

    // Combined width spans the full viewport width
    expect(panelBox.width + mapBox.width).toBeGreaterThanOrEqual(
      viewport.width - 2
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
    await page.getByRole("button", { name: "Map view" }).click();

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
    await page.getByRole("button", { name: "Map view" }).click();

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

    await page.goto(`/trips/${tripId}`);
    await page.getByRole("button", { name: "Map view" }).click();

    const panel = page.getByTestId("master-spots-panel");
    await expect(panel).toBeVisible();

    // Default: Group by Category
    await expect(panel.getByRole("button", { name: "Category" })).toHaveAttribute("aria-pressed", "true");
    await expect(panel.getByText("Culture")).toBeVisible();
    await expect(panel.getByText("Food")).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas")).toBeVisible();
    await expect(panel.getByTestId("spot-group-ideas").getByText("Maybe Kyoto?")).toBeVisible();

    // Switch to Group by Day
    await panel.getByRole("button", { name: "Day" }).click();
    await expect(panel.getByRole("button", { name: "Day" })).toHaveAttribute("aria-pressed", "true");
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
    await page.addInitScript(() => {
      class MockMap {
        constructor(_el: HTMLElement, options: Record<string, unknown>) {
          (window as unknown as { __capturedMapOptions?: Record<string, unknown> }).__capturedMapOptions = options;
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
      (window as unknown as { google: unknown }).google = {
        maps: {
          Map: MockMap,
          OverlayView: MockOverlayView,
          Marker: class {
            setMap() {}
            addListener() {}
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
          Size: class {},
          Point: class {},
        },
      };
    });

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
    await page.getByRole("button", { name: "Map view" }).click();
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
    // Commercial POIs hidden
    expect(hasStyler("poi.business", undefined, "visibility", "off")).toBe(true);
  });

  test("renders solid high-contrast Spot pins with Category and default colors", async ({
    page,
    authedMember,
  }) => {
    await page.addInitScript(() => {
      class MockMap {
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
            constructor(opts: Record<string, unknown>) {
              capturedMarkers.push(opts);
            }
            setMap() {}
            addListener() {}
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
        },
      };
    });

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
    await page.getByRole("button", { name: "Map view" }).click();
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

  test("renders Accommodation pins distinctly from Spot pins on the muted map", async ({
    page,
    authedMember,
  }) => {
    await page.addInitScript(() => {
      const capturedMarkers: Array<{
        title?: string;
        icon?: {
          url?: string;
          path?: unknown;
          fillColor?: string;
          strokeColor?: string;
          strokeWeight?: number;
        };
      }> = [];
      (window as unknown as { __capturedMarkers?: typeof capturedMarkers }).__capturedMarkers =
        capturedMarkers;

      class MockMap {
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
      (window as unknown as { google: unknown }).google = {
        maps: {
          Map: MockMap,
          OverlayView: MockOverlayView,
          Marker: class {
            constructor(options: (typeof capturedMarkers)[number]) {
              capturedMarkers.push(options);
            }
            setMap() {}
            addListener() {}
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
          Size: class {},
          Point: class {},
        },
      };
    });

    const seeded = await seedData({
      trips: [
        {
          name: "Accommodation Pin Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Senso-ji Temple",
              category_names: ["Culture"],
            },
          ],
          accommodations: [
            {
              name: "Park Hotel Tokyo",
              start_date: "2026-06-01",
              end_date: "2026-06-03",
            },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByRole("button", { name: "Map view" }).click();
    await expect(page.getByTestId("master-spots-panel")).toBeVisible();

    await expect
      .poll(async () => {
        return page.evaluate(
          () =>
            (
              window as unknown as {
                __capturedMarkers?: Array<{ title?: string }>;
              }
            ).__capturedMarkers?.length ?? 0
        );
      })
      .toBeGreaterThanOrEqual(2);

    const markers = await page.evaluate(
      () =>
        (
          window as unknown as {
            __capturedMarkers?: Array<{
              title?: string;
              icon?: {
                url?: string;
                path?: unknown;
                fillColor?: string;
                strokeColor?: string;
                strokeWeight?: number;
              };
            }>;
          }
        ).__capturedMarkers ?? []
    );

    const accMarker = markers.find((m) => m.title?.startsWith("Accommodation:"));
    const spotMarker = markers.find((m) => !m.title?.startsWith("Accommodation:"));

    expect(accMarker).toBeDefined();
    expect(spotMarker).toBeDefined();

    // Spot pin uses circular SVG data URL; Accommodation pin uses a distinct vector SVG path
    expect(spotMarker!.icon?.url).toContain("data:image/svg+xml");
    expect(typeof accMarker!.icon?.path).toBe("string");

    // High-contrast indigo fill with crisp white border
    expect(accMarker!.icon?.fillColor).toBe("#4F46E5");
    expect(accMarker!.icon?.strokeColor).toBe("#FFFFFF");
    expect(accMarker!.icon?.strokeWeight).toBeGreaterThanOrEqual(1.5);
  });
});
