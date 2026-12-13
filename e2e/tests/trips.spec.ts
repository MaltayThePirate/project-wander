import { test, expect, seedData } from "../fixtures/auth";

test.describe("Trip management", () => {
  test("Member with no Trips sees the empty state and can navigate to create their first Trip", async ({
    page,
    authedMember,
  }) => {
    expect(authedMember.email).toBe("member@example.com");
    await expect(page).toHaveURL(/\/$/);

    await expect(page.getByRole("heading", { name: "Your Trips" })).toBeVisible();
    await expect(page.getByText(/no trips yet/i)).toBeVisible();

    await page.getByRole("link", { name: "Create your first trip" }).click();
    await expect(page).toHaveURL(/\/trips\/new/, { timeout: 15000 });
    await expect(page.getByRole("heading", { name: /where to, and when\?/i })).toBeVisible();
  });

  test("creating a Trip with a valid name and Trip Window redirects to the new Trip page and persists across reloads", async ({
    page,
    authedMember,
  }) => {
    expect(authedMember.email).toBe("member@example.com");
    await page.goto("/trips/new");

    await page.getByPlaceholder("e.g. Tokyo Trip").fill("Kyoto Autumn");
    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill("2026-10-10");
    await dateInputs.nth(1).fill("2026-10-18");

    await page.getByRole("button", { name: "Create Trip" }).click();

    await expect(page).toHaveURL(/\/trips\/\d+/, { timeout: 15000 });
    await expect(page.getByText("Kyoto Autumn")).toBeVisible({ timeout: 15000 });

    await page.reload();
    await expect(page.getByText("Kyoto Autumn")).toBeVisible({ timeout: 15000 });
  });

  test("attempting to create a Trip with an end date before its start date prevents creation", async ({
    page,
    authedMember,
  }) => {
    expect(authedMember.email).toBe("member@example.com");
    await page.goto("/trips/new");

    await page.getByPlaceholder("e.g. Tokyo Trip").fill("Invalid Window Trip");
    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill("2026-10-18");
    await dateInputs.nth(1).fill("2026-10-10");

    const createButton = page.getByRole("button", { name: "Create Trip" });
    await expect(createButton).toBeDisabled();

    await page.goto("/");
    await expect(page.getByText(/no trips yet/i)).toBeVisible();
  });

  test("existing Trips appear on the home page with their names and formatted date ranges and link into the Trip page", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Lisbon Spring",
          start_date: "2026-04-02",
          end_date: "2026-04-09",
          member_emails: [authedMember.email],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto("/");
    await expect(page.getByText("Lisbon Spring")).toBeVisible();
    await expect(page.getByText(/Apr 2.*Apr 9/)).toBeVisible();

    await page.getByRole("link", { name: /Lisbon Spring/ }).click();
    await expect(page).toHaveURL(new RegExp(`/trips/${tripId}$`), { timeout: 15000 });
    await expect(page.getByText("Lisbon Spring")).toBeVisible({ timeout: 15000 });
  });

  test("editing a Trip's name and Trip Window from the Trip page updates the UI and persists across reloads", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Oslo Weekend",
          start_date: "2026-06-01",
          end_date: "2026-06-04",
          member_emails: [authedMember.email],
        },
      ],
    });
    const tripId = seeded.trips[0].id;

    await page.goto(`/trips/${tripId}`);
    await page.getByTitle("Click to edit trip name or dates").click();

    await expect(page.getByRole("heading", { name: "Edit Trip Details" })).toBeVisible();
    await page.locator('form input[type="text"]').fill("Oslo Summer");
    const dateInputs = page.locator('form input[type="date"]');
    await dateInputs.nth(0).fill("2026-06-10");
    await dateInputs.nth(1).fill("2026-06-15");

    await page.getByRole("button", { name: /save/i }).click();

    await expect(page.getByRole("heading", { name: "Edit Trip Details" })).toBeHidden();
    await expect(page.getByText(/Oslo Summer/)).toBeVisible();
    await expect(page.getByTitle("Click to edit trip name or dates")).toContainText(/Jun 10.*Jun 15/);

    await page.reload();
    await expect(page.getByText(/Oslo Summer/)).toBeVisible({ timeout: 15000 });
    await expect(page.getByTitle("Click to edit trip name or dates")).toContainText(/Jun 10.*Jun 15/);
  });

  // Invite modal and /invites/trips/[token] page are not yet implemented in webui/
  test.fixme(
    "generating an invite link from the invite modal and having an authenticated second Member preview and accept the invite",
    async () => {}
  );
});
