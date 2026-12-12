import { test, expect, seedData } from "../fixtures/auth";

test.describe("Flights and Stays", () => {
  test("Member can add, edit, and delete their own Flight and changes persist across reloads", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Tokyo Spring",
          start_date: "2026-04-01",
          end_date: "2026-04-10",
          member_emails: [authedMember.email],
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Flights/i }).click();

    // Add a flight
    await page.getByRole("button", { name: /\+ Add flight/i }).click();
    await page.getByPlaceholder("UA 837").fill("NH 177");
    await page.getByPlaceholder("SEA").fill("SEA");
    await page.getByPlaceholder("HND").fill("HND");

    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill("2026-04-01");
    await dateInputs.nth(1).fill("2026-04-02");

    await page.getByRole("button", { name: /^Save$/i }).click();

    await expect(page.getByText("NH 177")).toBeVisible();
    await expect(page.getByText(/SEA.*HND|SEA/)).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(page.getByText("NH 177")).toBeVisible();

    // Edit the flight
    await page.getByRole("button", { name: /^Edit$/i }).click();
    await page.getByPlaceholder("UA 837").fill("JL 67");
    await page.getByRole("button", { name: /^Save$/i }).click();

    await expect(page.getByText("JL 67")).toBeVisible();
    await expect(page.getByText("NH 177")).not.toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(page.getByText("JL 67")).toBeVisible();

    // Delete the flight (hover card to reveal delete button, accept window.confirm)
    await page.getByText("JL 67").hover();
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "Delete flight" }).click();

    await expect(page.getByText("JL 67")).not.toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(page.getByText("JL 67")).not.toBeVisible();
  });

  test("adding a Flight with dates outside the Trip Window displays a non-blocking warning while still allowing the Flight to be saved", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Kyoto Autumn",
          start_date: "2026-10-10",
          end_date: "2026-10-20",
          member_emails: [authedMember.email],
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Flights/i }).click();

    await page.getByRole("button", { name: /\+ Add flight/i }).click();
    await page.getByPlaceholder("UA 837").fill("UA 837");
    await page.getByPlaceholder("SEA").fill("SFO");
    await page.getByPlaceholder("HND").fill("KIX");

    const dateInputs = page.locator('input[type="date"]');
    await dateInputs.nth(0).fill("2026-10-08");
    await dateInputs.nth(1).fill("2026-10-09");

    await expect(
      page.getByText(/outside your Trip Window/i)
    ).toBeVisible();

    await page.getByRole("button", { name: /^Save$/i }).click();
    await expect(page.getByText("UA 837")).toBeVisible();
  });

  test("Member's own Flights are displayed separately from other Members' Flights on the Trip", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      members: [{ name: "Alice Companion", email: "alice@example.com" }],
      trips: [
        {
          name: "Osaka Food Tour",
          start_date: "2026-05-01",
          end_date: "2026-05-07",
          member_emails: [authedMember.email, "alice@example.com"],
        },
      ],
      flights: [
        {
          trip_name: "Osaka Food Tour",
          user_email: authedMember.email,
          flight_number: "DL 123",
          departure_airport: "LAX",
          arrival_airport: "KIX",
          departure_time: "2026-05-01T10:00:00Z",
          arrival_time: "2026-05-02T14:00:00Z",
        },
        {
          trip_name: "Osaka Food Tour",
          user_email: "alice@example.com",
          flight_number: "AA 456",
          departure_airport: "JFK",
          arrival_airport: "KIX",
          departure_time: "2026-05-01T11:00:00Z",
          arrival_time: "2026-05-02T15:00:00Z",
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Flights/i }).click();

    await expect(page.getByText("DL 123")).toBeVisible();
    await expect(page.getByText("Other Members")).toBeVisible();
    await expect(page.getByText("Alice Companion")).toBeVisible();
    await expect(page.getByText("AA 456")).toBeVisible();
  });

  test("seeded Accommodations appear on the Stays tab and a Member can delete an Accommodation, persisting across reloads", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Sapporo Winter",
          start_date: "2026-12-01",
          end_date: "2026-12-05",
          member_emails: [authedMember.email],
        },
      ],
      accommodations: [
        {
          trip_name: "Sapporo Winter",
          name: "Park Hyatt Niseko",
          address: "Niseko, Hokkaido",
          start_date: "2026-12-01",
          end_date: "2026-12-05",
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Stays/i }).click();

    await expect(page.getByText("Park Hyatt Niseko").first()).toBeVisible();

    await page.getByRole("button", { name: /delete/i }).first().click();
    await page.getByRole("button", { name: /^Delete$/i }).last().click();

    await expect(page.getByText("Park Hyatt Niseko").first()).not.toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /^Stays/i }).click();
    await expect(page.getByText("Park Hyatt Niseko").first()).not.toBeVisible();
  });

  test("Stays tab renders night-by-night coverage timeline, supports + Fill on missing nights, edit, and click-to-focus", async ({
    page,
    authedMember,
  }) => {
    const seeded = await seedData({
      trips: [
        {
          name: "Kyoto Nights",
          start_date: "2026-05-12",
          end_date: "2026-05-15",
          member_emails: [authedMember.email],
        },
      ],
      accommodations: [
        {
          trip_name: "Kyoto Nights",
          name: "Hotel The Mitsui",
          address: "Nakagyo Ward, Kyoto",
          start_date: "2026-05-12",
          end_date: "2026-05-14",
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Stays/i }).click();

    const timeline = page.getByTestId("stays-timeline");
    await expect(timeline).toBeVisible();

    // 3 nights: Tue 5/12, Wed 5/13, Thu 5/14
    const rows = timeline.getByTestId("stay-night-row");
    await expect(rows).toHaveCount(3);
    await expect(rows.nth(0).getByTestId("stay-night-label")).toHaveText("Tue 5/12");
    await expect(rows.nth(1).getByTestId("stay-night-label")).toHaveText("Wed 5/13");
    await expect(rows.nth(2).getByTestId("stay-night-label")).toHaveText("Thu 5/14");

    // First two nights covered by Hotel The Mitsui; third night missing
    await expect(rows.nth(0).getByTestId("stay-covered-card")).toContainText("Hotel The Mitsui");
    await expect(rows.nth(1).getByTestId("stay-covered-card")).toContainText("Hotel The Mitsui");
    const missingSlot = rows.nth(2).getByTestId("stay-missing-slot");
    await expect(missingSlot).toBeVisible();
    await expect(missingSlot).toContainText("No stay booked");
    await expect(missingSlot).toContainText("+ Fill");

    // Click + Fill on Thu 5/14 -> modal opens pre-populated with 2026-05-14 to 2026-05-15
    await missingSlot.click();
    const modal = page.getByTestId("accommodation-modal");
    await expect(modal).toBeVisible();
    await expect(modal.getByTestId("accommodation-start-date-input")).toHaveValue("2026-05-14");
    await expect(modal.getByTestId("accommodation-end-date-input")).toHaveValue("2026-05-15");

    await modal.getByTestId("accommodation-name-input").fill("Sowaka Ryokan");
    await modal.getByTestId("accommodation-submit-button").click();
    await expect(modal).not.toBeVisible();

    // Third night is now covered by Sowaka Ryokan
    const thirdNightCard = rows.nth(2).getByTestId("stay-covered-card");
    await expect(thirdNightCard).toContainText("Sowaka Ryokan");

    // Click to focus Sowaka Ryokan
    await thirdNightCard.click();
    await expect(thirdNightCard).toHaveAttribute("data-focused", "true");

    // Edit Sowaka Ryokan -> updates timeline
    await thirdNightCard.getByTestId("stay-edit-button").click();
    await expect(modal).toBeVisible();
    await modal.getByTestId("accommodation-name-input").fill("Sowaka Kyoto");
    await modal.getByTestId("accommodation-submit-button").click();
    await expect(modal).not.toBeVisible();

    await expect(rows.nth(2).getByTestId("stay-covered-card")).toContainText("Sowaka Kyoto");
  });
});
