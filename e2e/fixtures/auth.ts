import { test as base, type Page } from "@playwright/test";

const API_URL = process.env.API_URL || `http://localhost:${process.env.E2E_API_PORT || "3002"}`;

export interface SeededMember {
  id: number;
  name: string;
  email: string;
}

export async function resetDatabase(): Promise<void> {
  const res = await fetch(`${API_URL}/test/reset`, { method: "POST" });
  if (!res.ok) {
    throw new Error(`POST /test/reset failed with ${res.status}`);
  }
}

export async function seedData(payload: {
  members?: Array<{ name: string; email: string }>;
  trips?: Array<{
    name: string;
    start_date: string;
    end_date: string;
    member_emails?: string[];
    spots?: Array<{
      name: string;
      member_email?: string;
      lat?: number;
      lng?: number;
      category_names?: string[];
      address?: string;
    }>;
    accommodations?: Array<{
      name: string;
      start_date: string;
      end_date: string;
      lat?: number;
      lng?: number;
      address?: string;
    }>;
  }>;
  flights?: Array<{
    trip_name: string;
    user_email: string;
    flight_number: string;
    departure_airport: string;
    arrival_airport: string;
    departure_time: string;
    arrival_time: string;
  }>;
  accommodations?: Array<{
    trip_name: string;
    name: string;
    address?: string;
    start_date: string;
    end_date: string;
    latitude?: number;
    longitude?: number;
  }>;
}) {
  const res = await fetch(`${API_URL}/test/seed`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    throw new Error(`POST /test/seed failed with ${res.status}`);
  }
  return res.json();
}

export async function mintToken(email: string): Promise<string> {
  const res = await fetch(`${API_URL}/test/auth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    throw new Error(`POST /test/auth/token failed with ${res.status}`);
  }
  const data = await res.json();
  return data.token;
}

export async function loginAs(page: Page, email: string): Promise<void> {
  const token = await mintToken(email);
  await page.goto(`/auth/callback?token=${encodeURIComponent(token)}`);
  await page.waitForURL((url) => !url.pathname.startsWith("/auth/callback"));
}

export const test = base.extend<{
  authedMember: SeededMember;
}>({
  authedMember: async ({ page }, use) => {
    await resetDatabase();
    const seeded = await seedData({
      members: [{ name: "Test Member", email: "member@example.com" }],
    });
    const member: SeededMember = seeded.members[0];
    await loginAs(page, member.email);
    await use(member);
  },
});

export { expect } from "@playwright/test";
