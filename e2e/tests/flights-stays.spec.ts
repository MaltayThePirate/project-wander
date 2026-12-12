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

    const arrivalTimeline = page.getByTestId("order-of-arrival-timeline");
    await expect(arrivalTimeline.getByText(/NH 177/)).toBeVisible();
    await expect(arrivalTimeline.getByText(/SEA.*HND/)).toBeVisible();

    // Reload and verify persistence
    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(arrivalTimeline.getByText(/NH 177/)).toBeVisible();

    // Edit the flight
    await arrivalTimeline.getByRole("button", { name: /^Edit$/i }).click();
    await page.getByPlaceholder("UA 837").fill("JL 67");
    await page.getByRole("button", { name: /^Save$/i }).click();

    await expect(arrivalTimeline.getByText(/JL 67/)).toBeVisible();
    await expect(arrivalTimeline.getByText(/NH 177/)).not.toBeVisible();

    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(arrivalTimeline.getByText(/JL 67/)).toBeVisible();

    // Delete the flight (accept window.confirm)
    page.once("dialog", (dialog) => dialog.accept());
    await arrivalTimeline.getByRole("button", { name: "Delete flight" }).click();

    await expect(page.getByText(/JL 67/)).toHaveCount(0);

    await page.reload();
    await page.getByRole("button", { name: /^Flights/i }).click();
    await expect(page.getByText(/JL 67/)).toHaveCount(0);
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
    await expect(
      page.getByTestId("order-of-arrival-timeline").getByText(/UA 837/)
    ).toBeVisible();
  });

  test("Flights tab renders chronological Order of Arrival and Order of Departure timelines across all Members", async ({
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
          // Departs earlier (May 1 08:00), arrives later (May 2 18:00)
          trip_name: "Osaka Food Tour",
          user_email: authedMember.email,
          flight_number: "DL 123",
          departure_airport: "LAX",
          arrival_airport: "KIX",
          departure_time: "2026-05-01T08:00:00Z",
          arrival_time: "2026-05-02T18:00:00Z",
        },
        {
          // Departs later (May 1 12:00), arrives earlier (May 2 10:00)
          trip_name: "Osaka Food Tour",
          user_email: "alice@example.com",
          flight_number: "AA 456",
          departure_airport: "JFK",
          arrival_airport: "KIX",
          departure_time: "2026-05-01T12:00:00Z",
          arrival_time: "2026-05-02T10:00:00Z",
        },
      ],
    });
    const trip = seeded.trips[0];

    await page.goto(`/trips/${trip.id}`);
    await page.getByRole("button", { name: /^Flights/i }).click();

    // Order of Arrival: Alice (10:00) before authedMember (18:00)
    const arrivalTimeline = page.getByTestId("order-of-arrival-timeline");
    await expect(arrivalTimeline.getByText("Order of Arrival")).toBeVisible();
    const arrivalItems = arrivalTimeline.getByTestId("arrival-timeline-item");
    await expect(arrivalItems).toHaveCount(2);
    await expect(arrivalItems.nth(0)).toContainText("1. Alice Companion");
    await expect(arrivalItems.nth(0)).toContainText("AA 456");
    await expect(arrivalItems.nth(0).getByRole("button", { name: /^Edit$/i })).toHaveCount(0);

    await expect(arrivalItems.nth(1)).toContainText("2.");
    await expect(arrivalItems.nth(1)).toContainText("DL 123");
    await expect(arrivalItems.nth(1).getByRole("button", { name: /^Edit$/i })).toBeVisible();

    // Order of Departure: authedMember (08:00) before Alice (12:00)
    const departureTimeline = page.getByTestId("order-of-departure-timeline");
    await expect(departureTimeline.getByText("Order of Departure")).toBeVisible();
    const departureItems = departureTimeline.getByTestId("departure-timeline-item");
    await expect(departureItems).toHaveCount(2);
    await expect(departureItems.nth(0)).toContainText("1.");
    await expect(departureItems.nth(0)).toContainText("DL 123");
    await expect(departureItems.nth(1)).toContainText("2. Alice Companion");
    await expect(departureItems.nth(1)).toContainText("AA 456");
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
});
