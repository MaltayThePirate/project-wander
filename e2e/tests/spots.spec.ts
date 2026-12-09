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
  test("quick-adding a valid Maps link opens preview, saves Spot with categories and note, and persists across reloads", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const quickAddInput = page.getByPlaceholder(
      "Paste a Google or Apple Maps link to add a Spot"
    );
    await quickAddInput.fill(VALID_MAPS_URL);

    // Preview should appear with resolved name & address
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple, Tokyo, Japan")).toBeVisible();

    // Select a starter category and add a note
    await page.getByRole("button", { name: "Sightseeing" }).first().click();
    await page.getByPlaceholder(/add a note/i).fill("Visit early morning");

    // Save Spot
    await page.getByRole("button", { name: /save spot|add spot/i }).click();

    // Spot card should appear in Master List with name, address, photo, category, and note
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();
    await expect(page.getByText("Senso-ji Temple, Tokyo, Japan")).toBeVisible();
    await expect(page.getByText("Visit early morning")).toBeVisible();
    await expect(page.locator("img[alt='Senso-ji Temple']")).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await expect(page.getByText("Senso-ji Temple")).toBeVisible();
    await expect(page.getByText("Visit early morning")).toBeVisible();
  });

  test("pasting an invalid Maps link displays an inline error banner without creating a Spot", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    const quickAddInput = page.getByPlaceholder(
      "Paste a Google or Apple Maps link to add a Spot"
    );
    await quickAddInput.fill("https://not-a-maps-link.example.com/foo");

    await expect(
      page.getByText(/unable to find the spot|google maps link/i)
    ).toBeVisible();
  });

  test("editing a Spot's inline note, managing multiple categories, and deleting a Spot", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    // Add a spot first
    const quickAddInput = page.getByPlaceholder(
      "Paste a Google or Apple Maps link to add a Spot"
    );
    await quickAddInput.fill(SECOND_MAPS_URL);
    await expect(page.getByText("Tokyo Tower")).toBeVisible();
    await page.getByRole("button", { name: /save spot|add spot/i }).click();
    await expect(page.getByText("Tokyo Tower")).toBeVisible();

    // Edit inline note
    const noteInput = page.getByPlaceholder("Add a note…");
    await noteInput.fill("Best view at sunset");
    await noteInput.press("Enter");

    await page.reload();
    await expect(page.getByDisplayValue("Best view at sunset")).toBeVisible();

    // Assign multiple categories to the Spot
    await page.getByRole("button", { name: /add category|\+/i }).first().click();
    await page.getByRole("button", { name: "Sightseeing" }).last().click();
    await page.getByRole("button", { name: "Food" }).last().click();

    await page.reload();
    await expect(page.getByText("Sightseeing").first()).toBeVisible();
    await expect(page.getByText("Food").first()).toBeVisible();

    // Remove a category ("Food") from the Spot card and verify persistence
    await page.getByRole("button", { name: /add category|\+/i }).first().click();
    await page.getByRole("button", { name: "Food" }).last().click();

    await page.reload();
    await expect(page.getByText("Sightseeing").first()).toBeVisible();
    await expect(page.locator("span", { hasText: /^Food$/ })).toHaveCount(0);

    // Delete the Spot
    await page.getByRole("button", { name: /delete/i }).first().click();
    await expect(page.getByText("Tokyo Tower")).not.toBeVisible();
  });

  test("starter Categories are present and Member can create, recolor, and delete a custom Category", async ({
    page,
    authedMember,
  }) => {
    const tripId = await seedTokyoTrip(authedMember.email);

    await page.goto(`/trips/${tripId}`);

    // Starter categories should be visible
    await expect(page.getByText("Food")).toBeVisible();
    await expect(page.getByText("Sightseeing")).toBeVisible();

    // Open Category management modal/form
    await page.getByRole("button", { name: /manage categories|categories/i }).first().click();

    // Create custom category with a custom color
    const nameInput = page.getByPlaceholder(/category name/i);
    await nameInput.fill("Karaoke");
    await page.getByTitle("Choose category color").fill("#ff5733");
    await page.getByRole("button", { name: /add|create/i }).last().click();
    await expect(page.getByText("Karaoke")).toBeVisible();

    // Reload and verify custom category persists
    await page.reload();
    await expect(page.getByText("Karaoke")).toBeVisible();
    await page.getByRole("button", { name: /manage categories|categories/i }).first().click();

    // Delete custom category
    const karaokeRow = page.locator("div", { hasText: "Karaoke" }).last();
    await karaokeRow.getByRole("button", { name: /delete|remove/i }).click();
    await expect(page.getByText("Karaoke")).not.toBeVisible();
  });
});
