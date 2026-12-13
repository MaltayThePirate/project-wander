import { test, expect, seedData } from "../fixtures/auth";

const VALID_MAPS_URL =
  "https://www.google.com/maps/place/Senso-ji+Temple/@35.7147651,139.7966553,17z";
const SECOND_MAPS_URL =
  "https://www.google.com/maps/place/Tokyo+Tower/@35.6585805,139.7454329,17z";

async function seedTokyoTrip(memberEmail: string) {
  const seeded = await seedData({
    trips: [
      {
        name: "Tokyo Adventure",
        start_date: "2026-10-01",
        end_date: "2026-10-10",
        member_emails: [memberEmail],
      },
    ],
  });
  return seeded.trips[0].id;
}

test.describe("Spots and Categories", () => {
  test("searching for a place in Google Places, selecting a result, and saving Spot with categories and note persists across reloads", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Senso-ji Temple");

    // Select the stubbed Google Places result from the dropdown
    await page.getByRole("option", { name: /Senso-ji Temple/i }).click();

    // Preview modal should appear with resolved name, address, and photo
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toBeVisible();
    await expect(page.getByText("Senso-ji Temple, Tokyo, Japan")).toBeVisible();
    await expect(page.locator("img[alt='Senso-ji Temple']")).toBeVisible();

    // Select a starter category and add a note
    await page.getByTestId("spot-preview-modal").getByRole("button", { name: "Landmarks" }).click();
    await page.getByPlaceholder(/optional note|add a note/i).fill("Visit early morning");

    // Save Spot
    await page.getByRole("button", { name: /save spot|add spot|^add$/i }).click();

    // Spot card should appear in Master List with name, address, photo, category, and note
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toBeVisible();
    await expect(page.getByText("Senso-ji Temple, Tokyo, Japan")).toBeVisible();
    await expect(page.getByText("Visit early morning")).toBeVisible();
    await expect(page.locator("img[alt='Senso-ji Temple']")).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toBeVisible();
    await expect(page.getByText("Visit early morning")).toBeVisible();
  });

  test("saving a Spot from confirmation pop-up with blank Categories and blank Spot Note succeeds", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Tokyo Tower");
    await page.getByRole("option", { name: /Tokyo Tower/i }).click();

    await expect(page.getByText("Tokyo Tower", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /save spot|add spot|^add$/i }).click();

    await expect(page.getByText("Tokyo Tower", { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText("Tokyo Tower", { exact: true })).toBeVisible();
  });

  test("attempting to save a duplicate Spot via Google Places search shows a clear error in the confirmation pop-up and does not duplicate it", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Senso-ji Temple");
    await page.getByRole("option", { name: /Senso-ji Temple/i }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toBeVisible();

    // Attempt to add the same Spot again via Google Places search
    await searchInput.fill("Senso-ji Temple");
    await page.getByRole("option", { name: /Senso-ji Temple/i }).click();
    await page.getByRole("button", { name: "Add", exact: true }).click();

    // Confirmation pop-up should display a clear duplicate error message
    await expect(page.getByText(/already been added to this trip/i)).toBeVisible();

    // Cancel out of the confirmation pop-up
    await page.getByRole("button", { name: /cancel/i }).click();

    // Master List should still have only one Senso-ji Temple
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toHaveCount(1);
    await page.reload();
    await expect(page.getByText("Senso-ji Temple", { exact: true })).toHaveCount(1);
  });

  test("cancelling out of the confirmation pop-up closes it without saving a Spot", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Shibuya Crossing");
    await page.getByRole("option", { name: /Shibuya Crossing/i }).click();

    await expect(page.getByText("Shibuya Crossing", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /cancel/i }).click();

    await expect(page.getByText("Shibuya Crossing", { exact: true })).not.toBeVisible();
    await page.reload();
    await expect(page.getByText("Shibuya Crossing", { exact: true })).not.toBeVisible();
  });

  test("searching for a query with no matches displays empty state without creating a Spot", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("no-results-xyz");

    await expect(page.getByText(/no places found/i)).toBeVisible();
  });

  test("biases Google Places search toward current map viewport while still returning global results", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    const searchRequests: URL[] = [];
    page.on("request", (req) => {
      if (req.url().includes("/places/search")) {
        searchRequests.push(new URL(req.url()));
      }
    });

    await page.goto(`/trips/${tripId}`);

    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Tower");

    const options = page.getByRole("option");
    await expect(options.first()).toContainText("Tokyo Tower");
    await expect(page.getByRole("option", { name: /Eiffel Tower/i })).toBeVisible();

    expect(searchRequests.length).toBeGreaterThan(0);
    const lastReq = searchRequests[searchRequests.length - 1];
    expect(lastReq.searchParams.get("lat")).toBeTruthy();
    expect(lastReq.searchParams.get("lng")).toBeTruthy();

    // Global query for a place outside the Tokyo viewport still returns results
    await searchInput.fill("Eiffel Tower");
    await expect(page.getByRole("option", { name: /Eiffel Tower/i })).toBeVisible();
  });

  test("editing a Spot's inline note, managing multiple categories, and deleting a Spot", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    // Add a spot first via Google Places search
    const searchInput = page.getByPlaceholder("Search for a place or address...");
    await searchInput.fill("Tokyo Tower");
    await page.getByRole("option", { name: /Tokyo Tower/i }).click();
    await expect(page.getByText("Tokyo Tower", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: /save spot|add spot|^add$/i }).click();
    await expect(page.getByText("Tokyo Tower", { exact: true })).toBeVisible();

    // Edit inline note
    await page.getByTitle("Click to edit note").click();
    const noteInput = page.getByPlaceholder("Add a note…");
    await noteInput.fill("Best view at sunset");
    await noteInput.press("Enter");

    await expect(page.getByTestId("master-spots-panel").getByText(/Best view at sunset/)).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("master-spots-panel").getByText(/Best view at sunset/)).toBeVisible();

    // Assign multiple categories to the Spot
    await page.getByRole("button", { name: /add category|\+/i }).first().click();
    await page.getByRole("button", { name: "Landmarks" }).last().click();
    await page.getByRole("button", { name: "Places to Eat" }).last().click();

    await page.reload();
    await expect(page.getByText("Landmarks").first()).toBeVisible();
    await expect(page.getByText("Places to Eat").first()).toBeVisible();

    // Remove a category ("Places to Eat") from the Spot card and verify persistence
    await page.getByRole("button", { name: /add category|\+/i }).first().click();
    await page.getByRole("button", { name: "Places to Eat" }).last().click();

    await page.reload();
    await expect(page.getByText("Landmarks").first()).toBeVisible();

    // Delete the Spot
    const panel = page.getByTestId("master-spots-panel");
    await panel.getByRole("button", { name: /delete/i }).first().click();
    await panel.getByRole("button", { name: /^Delete$/i }).last().click();
    await expect(panel.getByText("Tokyo Tower", { exact: true })).not.toBeVisible();
  });

  test("starter Categories are present and Member can create, recolor, and delete a custom Category", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    // Starter categories should be visible
    await expect(page.getByText("Places to Eat")).toBeVisible();
    await expect(page.getByText("Landmarks")).toBeVisible();

    // Open Manage Categories pop-up overlay modal
    await page.getByTestId("manage-categories-button").click();
    const modal = page.getByTestId("manage-categories-modal");
    await expect(modal).toBeVisible();

    // Create custom category with a custom color
    const nameInput = modal.getByPlaceholder(/category name/i);
    await nameInput.fill("Karaoke");
    await modal.getByTitle("Choose category color").fill("#ff5733");
    await modal.getByRole("button", { name: /add|create/i }).last().click();
    await expect(modal.getByText("Karaoke", { exact: true })).toBeVisible();

    // Close modal, reload, and verify custom category persists
    await modal.getByRole("button", { name: "Close" }).click();
    await expect(modal).not.toBeVisible();
    await page.reload();
    await expect(page.getByText("Karaoke").first()).toBeVisible();

    // Re-open modal and change color, verifying end-to-end persistence
    await page.getByTestId("manage-categories-button").click();
    await expect(modal).toBeVisible();
    const colorInput = modal.getByLabel("Change color for Karaoke");
    await colorInput.fill("#1d4ed8");
    await colorInput.dispatchEvent("change");
    await expect(colorInput).toHaveValue("#1d4ed8");

    await page.reload();
    await page.getByTestId("manage-categories-button").click();
    await expect(modal.getByLabel("Change color for Karaoke")).toHaveValue("#1d4ed8");

    // Delete custom category (with confirmation)
    await modal.getByRole("button", { name: "Remove Karaoke" }).click();
    await modal.getByRole("button", { name: /^Delete$/i }).click();
    await expect(modal.getByText("Karaoke", { exact: true })).not.toBeVisible();
  });

  test("rendering SpotCard in Spots tab emits no React unique key console errors", async ({
    page,
    authedMember,
  }) => {
    const keyErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error" && /unique "key" prop/i.test(msg.text())) {
        keyErrors.push(msg.text());
      }
    });

    const seeded = await seedData({
      trips: [
        {
          name: "Key Check Trip",
          start_date: "2026-10-01",
          end_date: "2026-10-05",
          member_emails: [authedMember.email],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await seedData({
      spots: [
        {
          trip_id: tripId,
          name: "Senso-ji Temple",
          source_url: VALID_MAPS_URL,
          address: "2-3-1 Asakusa, Taito City, Tokyo",
          latitude: 35.7147651,
          longitude: 139.7966553,
          owner_email: authedMember.email,
        },
      ],
    });

    await page.goto(`/trips/${tripId}`);
    await expect(page.getByText("Senso-ji Temple").first()).toBeVisible();

    expect(keyErrors).toEqual([]);
  });
});
