import type { Page } from "@playwright/test";
import { test, expect, seedData, mintToken } from "../fixtures/auth";

const API_URL = process.env.API_URL || `http://localhost:${process.env.E2E_API_PORT || "3002"}`;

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
          fromLatLngToContainerPixel: () => ({ x: 100, y: 100 }),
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
          PlacesServiceStatus: { OK: "OK" },
        },
      },
    };
  });
}

async function setMemberDayPlan(
  token: string,
  tripId: number,
  memberId: number,
  date: string,
  spotIds: number[]
) {
  const res = await fetch(`${API_URL}/trips/${tripId}/day-plans/${memberId}/${date}`, {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      spots: spotIds.map((spot_id, rank) => ({ spot_id, rank })),
    }),
  });
  if (!res.ok) {
    throw new Error(`PUT day-plans failed: ${res.status}`);
  }
}

async function getLatestMarkerSvg(page: Page, spotName: string): Promise<string | null> {
  return page.evaluate((name) => {
    const markers = (
      window as unknown as {
        __capturedMarkers?: Array<{ title?: string; icon?: { url?: string } }>;
      }
    ).__capturedMarkers || [];
    for (let i = markers.length - 1; i >= 0; i -= 1) {
      if (markers[i]?.title === name && markers[i]?.icon?.url) {
        return decodeURIComponent(markers[i].icon!.url!);
      }
    }
    return null;
  }, spotName);
}

test.describe("Cross-member coordination", () => {
  test("Show everyone toggle, hoverable Member icon stacks, quick '+' add, and map pin emphasis sync", async ({
    page,
    authedMember,
  }) => {
    await installGoogleMapsMock(page);

    const bobEmail = "bob@wander.test";
    const charlieEmail = "charlie@wander.test";

    const seeded = await seedData({
      members: [
        { name: "Bob Smith", email: bobEmail },
        { name: "Charlie Day", email: charlieEmail },
      ],
      trips: [
        {
          name: "Tokyo Group Trip",
          start_date: "2026-07-01",
          end_date: "2026-07-02",
          member_emails: [authedMember.email, bobEmail, charlieEmail],
          spots: [
            {
              name: "Senso-ji",
              member_email: authedMember.email,
              lat: 35.7148,
              lng: 139.7967,
            },
            {
              name: "Shibuya Sky",
              member_email: bobEmail,
              lat: 35.6584,
              lng: 139.7022,
            },
            {
              name: "Tsukiji Market",
              member_email: authedMember.email,
              lat: 35.6655,
              lng: 139.7707,
            },
          ],
        },
      ],
    });

    const trip = seeded.trips[0];
    const tripId = trip.id;
    const token = await mintToken(authedMember.email);

    const spotsRes = await fetch(`${API_URL}/trips/${tripId}/spots`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const tripSpots = await spotsRes.json();
    const spotsByName: Record<string, number> = {};
    for (const s of tripSpots) {
      spotsByName[s.name] = s.id;
    }
    const membersByEmail: Record<string, number> = {};
    for (const m of seeded.members || []) {
      membersByEmail[m.email] = m.id;
    }

    const aliceId = authedMember.id;
    const bobId = membersByEmail[bobEmail];
    const charlieId = membersByEmail[charlieEmail];

    // Senso-ji is planned by all 3 members (tests 2 badges + "+1" overflow)
    await setMemberDayPlan(token, tripId, aliceId, "2026-07-01", [spotsByName["Senso-ji"]]);
    await setMemberDayPlan(token, tripId, aliceId, "2026-07-02", [spotsByName["Tsukiji Market"]]);
    await setMemberDayPlan(token, tripId, bobId, "2026-07-01", [
      spotsByName["Senso-ji"],
      spotsByName["Shibuya Sky"],
    ]);
    await setMemberDayPlan(token, tripId, charlieId, "2026-07-02", [spotsByName["Senso-ji"]]);

    await page.goto(`/trips/${tripId}`);

    // 1. Spots tab: MemberIconStack with 2 badges + "+1" overflow and hover tooltip
    const spotStack = page.getByTestId(`spot-member-stack-${spotsByName["Senso-ji"]}`);
    await expect(spotStack).toBeVisible();
    await expect(spotStack.getByTestId("member-icon-badge")).toHaveCount(2);
    await expect(spotStack.getByTestId("member-icon-overflow")).toHaveText("+1");

    await spotStack.hover();
    const tooltip = spotStack.getByTestId("member-icon-tooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toContainText(authedMember.name);
    await expect(tooltip).toContainText("Bob Smith");
    await expect(tooltip).toContainText("Charlie Day");
    await expect(tooltip).toContainText("Wed 7/1");
    await expect(tooltip).toContainText("Thu 7/2");

    // Overlapping map pin SVG for Senso-ji includes compact member stack
    await expect
      .poll(async () => {
        const svg = await getLatestMarkerSvg(page, "Senso-ji");
        return Boolean(svg && svg.includes('data-member-stack="true"') && svg.includes("+1"));
      })
      .toBe(true);

    // 2. Switch to Plans tab and select Day 1 (2026-07-01)
    await page.getByTestId("workspace-tab-plans").click();
    await page.getByTestId("plans-day-pill-2026-07-01").click();

    const day1Section = page.getByTestId("plans-day-section-2026-07-01");
    const showEveryoneSwitch = page.getByRole("switch", { name: "Show everyone" });
    await expect(showEveryoneSwitch).toHaveAttribute("aria-checked", "false");

    // Only Alice's spot (Senso-ji) is visible; Bob's spot (Shibuya Sky) is not yet shown
    const sensoRow = day1Section.getByTestId(`plan-spot-2026-07-01-${spotsByName["Senso-ji"]}`);
    await expect(sensoRow).toBeVisible();
    await expect(sensoRow).toHaveAttribute("draggable", "true");
    await expect(
      day1Section.getByTestId(`plan-spot-2026-07-01-${spotsByName["Shibuya Sky"]}`)
    ).toHaveCount(0);

    // Map pin for Shibuya Sky is greyed out (#94A3B8) when Show everyone is OFF
    await expect
      .poll(async () => {
        const svg = await getLatestMarkerSvg(page, "Shibuya Sky");
        return Boolean(svg && svg.includes('fill="#94A3B8"'));
      })
      .toBe(true);

    // 3. Toggle "Show everyone" ON
    await showEveryoneSwitch.click();
    await expect(showEveryoneSwitch).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("plans-drag-hint")).toHaveText("Drag locked");

    // Drag-and-drop is locked while Show everyone is enabled
    await expect(sensoRow).toHaveAttribute("draggable", "false");

    // Shibuya Sky now appears in Day 1 with MemberIconStack and quick "+" button
    const shibuyaRow = day1Section.getByTestId(
      `plan-spot-2026-07-01-${spotsByName["Shibuya Sky"]}`
    );
    await expect(shibuyaRow).toBeVisible();
    await expect(shibuyaRow).toHaveAttribute("data-in-my-plan", "false");
    await expect(
      shibuyaRow.getByTestId(`plan-member-stack-2026-07-01-${spotsByName["Shibuya Sky"]}`)
    ).toBeVisible();

    // Map pin for Shibuya Sky is now emphasized (no longer greyed out)
    await expect
      .poll(async () => {
        const svg = await getLatestMarkerSvg(page, "Shibuya Sky");
        return Boolean(svg && !svg.includes('fill="#94A3B8"'));
      })
      .toBe(true);

    // 4. Click quick "+" button to add Shibuya Sky to current member's Day 1 plan
    const quickAddBtn = day1Section.getByTestId(
      `quick-add-spot-2026-07-01-${spotsByName["Shibuya Sky"]}`
    );
    await expect(quickAddBtn).toBeVisible();
    await quickAddBtn.click();

    await expect(shibuyaRow).toHaveAttribute("data-in-my-plan", "true");
    await expect(quickAddBtn).toHaveCount(0);

    // Turning "Show everyone" back OFF keeps Shibuya Sky in current member's Day 1 plan
    await showEveryoneSwitch.click();
    await expect(showEveryoneSwitch).toHaveAttribute("aria-checked", "false");
    await expect(shibuyaRow).toBeVisible();
  });
});
