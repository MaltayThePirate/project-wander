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

  test("renders full-screen map with docked full-height Master Spots side panel", async ({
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

  test("collapses and expands the Master Spots side panel to reveal full-screen map", async ({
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

  test("resizes Master Spots side panel width within min/max bounds via drag handle", async ({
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
});
