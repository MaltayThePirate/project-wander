import type { Page } from "@playwright/test";
import { test, expect, seedData } from "../fixtures/auth";

async function installGoogleMapsMock(page: Page) {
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
          opts: Record<string, unknown>;
          constructor(opts: Record<string, unknown>) {
            this.opts = opts;
            capturedMarkers.push(opts);
          }
          setIcon(icon: unknown) {
            this.opts.icon = icon;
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

test.describe("Day Plan tab", () => {
  test("opens Plans tab, displays shorthand weekday + M/D pills and All view, and navigates days", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Kyoto Weekend",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [{ name: "Fushimi Inari", category_names: ["Sightseeing"] }],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);

    const tabNav = page.getByTestId("workspace-sidebar-tabs");
    await expect(tabNav.getByRole("button", { name: "Spots" })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: "Plans" })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: "Flights" })).toBeVisible();
    await expect(tabNav.getByRole("button", { name: "Stays" })).toBeVisible();

    await tabNav.getByRole("button", { name: "Plans" }).click();

    const selector = page.getByTestId("plans-day-selector");
    await expect(selector.getByTestId("plans-day-pill-all")).toHaveText("All");
    await expect(selector.getByTestId("plans-day-pill-all")).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    await expect(selector.getByTestId("plans-day-pill-2026-06-01")).toHaveText("Mon 6/1");
    await expect(selector.getByTestId("plans-day-pill-2026-06-02")).toHaveText("Tue 6/2");
    await expect(selector.getByTestId("plans-day-pill-2026-06-03")).toHaveText("Wed 6/3");

    // In All view, all 3 day sections are visible
    await expect(page.getByTestId("plans-day-section-2026-06-01")).toBeVisible();
    await expect(page.getByTestId("plans-day-section-2026-06-02")).toBeVisible();
    await expect(page.getByTestId("plans-day-section-2026-06-03")).toBeVisible();
    await expect(page.getByText("No spots planned for Mon 6/1")).toBeVisible();

    // Select Tue 6/2 -> only Tue 6/2 section is visible
    await selector.getByTestId("plans-day-pill-2026-06-02").click();
    await expect(page.getByTestId("plans-day-section-2026-06-02")).toBeVisible();
    await expect(page.getByTestId("plans-day-section-2026-06-01")).toHaveCount(0);
    await expect(page.getByText("No spots planned for Tue 6/2")).toBeVisible();
  });

  test("adds spots from Master List with category filter, reorders with move-up/down, persists across reload, and removes without deleting from Master List", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Itinerary",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          spots: [
            { name: "Senso-ji Temple", category_names: ["Culture"] },
            { name: "Tsukiji Market", category_names: ["Food"] },
            { name: "Meiji Shrine", category_names: ["Culture"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByTestId("workspace-tab-plans").click();

    // Open + Add Spot picker on Mon 6/1
    await page.getByTestId("plans-add-spot-2026-06-01").click();
    const picker = page.getByTestId("plans-spot-picker-2026-06-01");
    await expect(picker.getByText("Add Spot to Mon 6/1")).toBeVisible();

    // Filter by Category: Food
    await picker.getByRole("button", { name: "Food", exact: true }).click();
    await expect(picker.getByText("Tsukiji Market")).toBeVisible();
    await expect(picker.getByText("Senso-ji Temple")).not.toBeVisible();

    // Add Tsukiji Market
    await picker.getByRole("button", { name: /Tsukiji Market/i }).click();

    // Switch filter to All and add Senso-ji Temple
    await picker.getByRole("button", { name: "All", exact: true }).click();
    await picker.getByRole("button", { name: /Senso-ji Temple/i }).click();

    // Close picker
    await picker.getByRole("button", { name: "Close spot picker" }).click();

    const day1 = page.getByTestId("plans-day-section-2026-06-01");
    await expect(day1.getByText("(2 spots)")).toBeVisible();
    await expect(day1.getByText("Tsukiji Market", { exact: true })).toBeVisible();
    await expect(day1.getByText("Senso-ji Temple", { exact: true })).toBeVisible();

    // Reorder: move Senso-ji Temple up so it becomes #1
    await day1.getByRole("button", { name: "Move Senso-ji Temple up" }).click();

    await expect
      .poll(async () => {
        const sensojiBox = await day1.getByText("Senso-ji Temple", { exact: true }).boundingBox();
        const tsukijiBox = await day1.getByText("Tsukiji Market", { exact: true }).boundingBox();
        if (!sensojiBox || !tsukijiBox) return 1;
        return sensojiBox.y - tsukijiBox.y;
      })
      .toBeLessThan(0);

    // Verify persistence across reload
    await page.reload();
    await page.getByTestId("workspace-tab-plans").click();
    const day1AfterReload = page.getByTestId("plans-day-section-2026-06-01");
    await expect(day1AfterReload.getByText("(2 spots)")).toBeVisible();

    const sensojiBoxAfterReload = await day1AfterReload
      .getByText("Senso-ji Temple", { exact: true })
      .boundingBox();
    const tsukijiBoxAfterReload = await day1AfterReload
      .getByText("Tsukiji Market", { exact: true })
      .boundingBox();
    expect(sensojiBoxAfterReload).not.toBeNull();
    expect(tsukijiBoxAfterReload).not.toBeNull();
    expect(sensojiBoxAfterReload!.y).toBeLessThan(tsukijiBoxAfterReload!.y);

    // Remove Tsukiji Market from Day Plan
    await day1AfterReload
      .getByRole("button", { name: "Remove Tsukiji Market from day plan" })
      .click();
    await expect(day1AfterReload.getByText("(1 spot)")).toBeVisible();
    await expect(day1AfterReload.getByText("Tsukiji Market", { exact: true })).not.toBeVisible();

    // Verify removal persists across reload
    await page.reload();
    await page.getByTestId("workspace-tab-plans").click();
    await expect(
      page.getByTestId("plans-day-section-2026-06-01").getByText("(1 spot)")
    ).toBeVisible();
    await expect(
      page.getByTestId("plans-day-section-2026-06-01").getByText("Tsukiji Market", { exact: true })
    ).not.toBeVisible();

    // Verify Tsukiji Market is still in the Trip's Master List (Spots tab)
    await page.getByTestId("workspace-tab-spots").click();
    await expect(page.getByText("Tsukiji Market", { exact: true })).toBeVisible();
  });

  test("reorders spots within a day and drags spots across days, persisting Rank and Day Plan assignment", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Drag Reorder & Cross-Day Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-02",
          member_emails: [authedMember.email],
          spots: [
            { name: "Tsukiji Market", category_names: ["Food"] },
            { name: "Senso-ji Temple", category_names: ["Culture"] },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Tsukiji Market", "Senso-ji Temple"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByTestId("workspace-tab-plans").click();

    const day1 = page.getByTestId("plans-day-section-2026-06-01");
    const day2 = page.getByTestId("plans-day-section-2026-06-02");

    const day1Rows = day1.locator('[draggable="true"]');
    await expect(day1Rows).toHaveCount(2);

    // 1. Within-day drag: drag Senso-ji Temple (2nd row) onto Tsukiji Market (1st row)
    await day1Rows.nth(1).dragTo(day1Rows.nth(0));

    await expect
      .poll(async () => {
        const sensojiBox = await day1.getByText("Senso-ji Temple", { exact: true }).boundingBox();
        const tsukijiBox = await day1.getByText("Tsukiji Market", { exact: true }).boundingBox();
        if (!sensojiBox || !tsukijiBox) return 1;
        return sensojiBox.y - tsukijiBox.y;
      })
      .toBeLessThan(0);

    // 2. Cross-day drag: drag Tsukiji Market from Mon 6/1 onto Tue 6/2 section
    const tsukijiRow = day1.locator('[draggable="true"]', { hasText: "Tsukiji Market" });
    await tsukijiRow.dragTo(day2);

    await expect(day1.getByText("(1 spot)")).toBeVisible();
    await expect(day1.getByText("Senso-ji Temple", { exact: true })).toBeVisible();
    await expect(day1.getByText("Tsukiji Market", { exact: true })).toHaveCount(0);

    await expect(day2.getByText("(1 spot)")).toBeVisible();
    await expect(day2.getByText("Tsukiji Market", { exact: true })).toBeVisible();

    // 3. Reload and verify cross-day assignment persisted
    await page.reload();
    await page.getByTestId("workspace-tab-plans").click();

    const day1Reloaded = page.getByTestId("plans-day-section-2026-06-01");
    const day2Reloaded = page.getByTestId("plans-day-section-2026-06-02");
    await expect(day1Reloaded.getByText("Senso-ji Temple", { exact: true })).toBeVisible();
    await expect(day1Reloaded.getByText("Tsukiji Market", { exact: true })).toHaveCount(0);
    await expect(day2Reloaded.getByText("Tsukiji Market", { exact: true })).toBeVisible();
  });

  test("syncs selected day in Plans tab with map pin emphasis and dimming", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const seeded = await seedData({
      trips: [
        {
          name: "Plans Map Sync Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-02",
          member_emails: [authedMember.email],
          spots: [
            {
              name: "Day 1 Shrine",
              category_names: ["Culture"],
              latitude: 35.7148,
              longitude: 139.7967,
            },
            {
              name: "Day 2 Ramen",
              category_names: ["Food"],
              latitude: 35.6595,
              longitude: 139.7004,
            },
          ],
          day_plans: [
            { date: "2026-06-01", spot_names: ["Day 1 Shrine"] },
            { date: "2026-06-02", spot_names: ["Day 2 Ramen"] },
          ],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByTestId("workspace-tab-plans").click();

    // Select Mon 6/1 in Plans tab -> Day 1 Shrine emphasized, Day 2 Ramen dimmed
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByTestId("plans-day-pill-2026-06-01").click();

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length)
      .toBeGreaterThanOrEqual(2);

    const day1Pins = (await getCapturedSvgMarkers(page)).slice(-2);
    const shrinePin = day1Pins.find((m) => m.title === "Day 1 Shrine");
    const ramenPin = day1Pins.find((m) => m.title === "Day 2 Ramen");
    expect(shrinePin).toBeDefined();
    expect(ramenPin).toBeDefined();
    expect(shrinePin!.svg).not.toContain('fill="#94A3B8"');
    expect(shrinePin!.svg).toContain('<g opacity="1"');
    expect(ramenPin!.svg).toContain('fill="#94A3B8"');
    expect(ramenPin!.svg).toContain('<g opacity="0.85"');

    // Select All in Plans tab -> both pins emphasized
    await page.evaluate(() => {
      (window as unknown as { __capturedMarkers: Array<unknown> }).__capturedMarkers.length = 0;
    });
    await page.getByTestId("plans-day-pill-all").click();

    await expect
      .poll(async () => (await getCapturedSvgMarkers(page)).length)
      .toBeGreaterThanOrEqual(2);

    const allPins = (await getCapturedSvgMarkers(page)).slice(-2);
    for (const pin of allPins) {
      expect(pin.svg).not.toContain('fill="#94A3B8"');
      expect(pin.svg).toContain('<g opacity="1"');
    }
  });

  test("displays read-only Accommodation and Flight context pills for matching dates", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Osaka Context Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-03",
          member_emails: [authedMember.email],
          accommodations: [
            {
              name: "Cross Hotel Osaka",
              start_date: "2026-06-01",
              end_date: "2026-06-02",
            },
          ],
        },
      ],
      flights: [
        {
          trip_name: "Osaka Context Trip",
          user_email: authedMember.email,
          flight_number: "NH101",
          departure_airport: "HND",
          arrival_airport: "KIX",
          departure_time: "2026-06-01T08:00:00Z",
          arrival_time: "2026-06-01T09:15:00Z",
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByTestId("workspace-tab-plans").click();

    const day1 = page.getByTestId("plans-day-section-2026-06-01");
    await expect(day1.getByText("Cross Hotel Osaka")).toBeVisible();
    await expect(day1.getByText(/NH101/)).toBeVisible();

    const day3 = page.getByTestId("plans-day-section-2026-06-03");
    await expect(day3.getByText("Cross Hotel Osaka")).toHaveCount(0);
    await expect(day3.getByText(/NH101/)).toHaveCount(0);
  });
});
