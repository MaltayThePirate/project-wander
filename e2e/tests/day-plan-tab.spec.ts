import { test, expect, seedData } from "../fixtures/auth";

test.describe("Day Plan tab", () => {
  test("opens Day Plan tab, navigates date chips, and shows empty state", async ({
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

    // Day Plan tab is visible alongside Spots, Flights, and Stays
    await expect(page.getByRole("button", { name: "Spots" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Plans" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Flights" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stays" })).toBeVisible();

    await page.getByRole("button", { name: "Plans" }).click();

    // Date chips for the Trip Window are visible
    await expect(page.getByRole("button", { name: "Jun 1" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Jun 2" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Jun 3" })).toBeVisible();

    // Empty state on Jun 1
    await expect(
      page.getByText("No spots planned for Jun 1")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Add Spot" })
    ).toBeVisible();

    // Navigate to Jun 2
    await page.getByRole("button", { name: "Jun 2" }).click();
    await expect(
      page.getByText("No spots planned for Jun 2")
    ).toBeVisible();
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
    await page.getByRole("button", { name: "Plans" }).click();

    // Open + Add Spot picker from empty state
    await page.getByRole("button", { name: "Add Spot" }).click();
    await expect(page.getByText("Add Spot to Jun 1")).toBeVisible();

    // Filter by Category: Food
    await page.getByRole("button", { name: "Food", exact: true }).click();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).not.toBeVisible();

    const panel = page.getByTestId("master-spots-panel");
    // Add Tsukiji Market
    await panel.getByRole("button", { name: /Tsukiji Market/i }).click();

    // Switch filter to All and add Senso-ji Temple
    await panel.getByRole("button", { name: "All", exact: true }).click();
    await panel.getByRole("button", { name: /Senso-ji Temple/i }).click();

    // Close picker
    await page.getByRole("button", { name: "Close spot picker" }).click();

    // Verify compact itinerary rows (count header, rank, spot name, category badges)
    await expect(page.getByText("Jun 1 (2 spots)")).toBeVisible();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();

    // Reorder: move Senso-ji Temple up so it becomes #1
    await page.getByRole("button", { name: "Move Senso-ji Temple up" }).click();

    await expect
      .poll(async () => {
        const sensojiBox = await page.getByText("Senso-ji Temple").boundingBox();
        const tsukijiBox = await page.getByText("Tsukiji Market").boundingBox();
        if (!sensojiBox || !tsukijiBox) return 1;
        return sensojiBox.y - tsukijiBox.y;
      })
      .toBeLessThan(0);

    // Verify persistence across reload
    await page.reload();
    await page.getByRole("button", { name: "Plans" }).click();
    await expect(page.getByText("Jun 1 (2 spots)")).toBeVisible();

    const sensojiBoxAfterReload = await page.getByText("Senso-ji Temple").boundingBox();
    const tsukijiBoxAfterReload = await page.getByText("Tsukiji Market").boundingBox();
    expect(sensojiBoxAfterReload).not.toBeNull();
    expect(tsukijiBoxAfterReload).not.toBeNull();
    expect(sensojiBoxAfterReload!.y).toBeLessThan(tsukijiBoxAfterReload!.y);

    // Move Senso-ji Temple back down
    await page.getByRole("button", { name: "Move Senso-ji Temple down" }).click();

    // Remove Tsukiji Market from Day Plan
    await page
      .getByRole("button", { name: "Remove Tsukiji Market from day plan" })
      .click();
    await expect(page.getByText("Jun 1 (1 spot)")).toBeVisible();
    await expect(page.getByText("Tsukiji Market")).not.toBeVisible();

    // Verify removal persists across reload
    await page.reload();
    await page.getByRole("button", { name: "Plans" }).click();
    await expect(page.getByText("Jun 1 (1 spot)")).toBeVisible();
    await expect(page.getByText("Tsukiji Market")).not.toBeVisible();

    // Verify Tsukiji Market is still in the Trip's Master List (Spots tab)
    await page.getByRole("button", { name: "Spots" }).click();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
  });

  test("reorders spots via drag-and-drop and persists across reload", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Drag Reorder Trip",
          start_date: "2026-06-01",
          end_date: "2026-06-02",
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
    await page.getByRole("button", { name: "Plans" }).click();

    await page.getByRole("button", { name: "Add Spot" }).click();
    await page.getByRole("button", { name: /Tsukiji Market/i }).click();
    await page.getByRole("button", { name: /Senso-ji Temple/i }).click();
    await page.getByRole("button", { name: "Close spot picker" }).click();

    const rows = page.locator('[draggable="true"]');
    await expect(rows).toHaveCount(2);

    // Drag Senso-ji Temple (second row) onto Tsukiji Market (first row)
    await rows.nth(1).dragTo(rows.nth(0));

    const sensojiBox = await page.getByText("Senso-ji Temple").boundingBox();
    const tsukijiBox = await page.getByText("Tsukiji Market").boundingBox();
    expect(sensojiBox).not.toBeNull();
    expect(tsukijiBox).not.toBeNull();
    expect(sensojiBox!.y).toBeLessThan(tsukijiBox!.y);

    // Verify drag-and-drop order persists across reload
    await page.reload();
    await page.getByRole("button", { name: "Plans" }).click();
    const sensojiBoxReloaded = await page.getByText("Senso-ji Temple").boundingBox();
    const tsukijiBoxReloaded = await page.getByText("Tsukiji Market").boundingBox();
    expect(sensojiBoxReloaded).not.toBeNull();
    expect(tsukijiBoxReloaded).not.toBeNull();
    expect(sensojiBoxReloaded!.y).toBeLessThan(tsukijiBoxReloaded!.y);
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
    await page.getByRole("button", { name: "Plans" }).click();

    const panel = page.getByTestId("master-spots-panel");
    // Jun 1 has both Accommodation and Flight context pills
    await expect(panel.getByText("Cross Hotel Osaka")).toBeVisible();
    await expect(panel.getByText(/NH101/)).toBeVisible();

    // Jun 3 has neither
    await panel.getByRole("button", { name: "Jun 3" }).click();
    await expect(panel.getByText("Cross Hotel Osaka")).not.toBeVisible();
    await expect(panel.getByText(/NH101/)).not.toBeVisible();
  });
});
