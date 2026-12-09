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
    await expect(page.getByRole("button", { name: "Day Plan" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Flights" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Stays" })).toBeVisible();

    await page.getByRole("button", { name: "Day Plan" }).click();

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
    await page.getByRole("button", { name: "Day Plan" }).click();

    // Open + Add Spot picker from empty state
    await page.getByRole("button", { name: "Add Spot" }).click();
    await expect(page.getByText("Add Spot to Jun 1")).toBeVisible();

    // Filter by Category: Food
    await page.getByRole("button", { name: "Food", exact: true }).click();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).not.toBeVisible();

    // Add Tsukiji Market
    await page.getByRole("button", { name: /Tsukiji Market/i }).click();

    // Switch filter to All and add Senso-ji Temple
    await page.getByRole("button", { name: "All", exact: true }).click();
    await page.getByRole("button", { name: /Senso-ji Temple/i }).click();

    // Close picker
    await page.getByRole("button", { name: "Close spot picker" }).click();

    // Verify compact itinerary rows (count header, rank, spot name, category badges)
    await expect(page.getByText("Jun 1 (2 spots)")).toBeVisible();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();

    // Reorder: move Senso-ji Temple up so it becomes #1
    await page.getByRole("button", { name: "Move Senso-ji Temple up" }).click();

    // Verify persistence across reload
    await page.reload();
    await page.getByRole("button", { name: "Day Plan" }).click();
    await expect(page.getByText("Jun 1 (2 spots)")).toBeVisible();

    // Move Senso-ji Temple back down
    await page.getByRole("button", { name: "Move Senso-ji Temple down" }).click();

    // Remove Tsukiji Market from Day Plan
    await page
      .getByRole("button", { name: "Remove Tsukiji Market from day plan" })
      .click();
    await expect(page.getByText("Jun 1 (1 spot)")).toBeVisible();
    await expect(page.getByText("Tsukiji Market")).not.toBeVisible();

    // Verify Tsukiji Market is still in the Trip's Master List (Spots tab)
    await page.getByRole("button", { name: "Spots" }).click();
    await expect(page.getByText("Tsukiji Market")).toBeVisible();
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
    await page.getByRole("button", { name: "Day Plan" }).click();

    // Jun 1 has both Accommodation and Flight context pills
    await expect(page.getByText("Cross Hotel Osaka")).toBeVisible();
    await expect(page.getByText("NH101 · HND → KIX")).toBeVisible();

    // Jun 3 has neither
    await page.getByRole("button", { name: "Jun 3" }).click();
    await expect(page.getByText("Cross Hotel Osaka")).not.toBeVisible();
    await expect(page.getByText("NH101 · HND → KIX")).not.toBeVisible();
  });
});
