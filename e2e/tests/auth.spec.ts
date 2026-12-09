import { test, expect, resetDatabase } from "../fixtures/auth";

test.describe("Authentication guards and logout", () => {
  test("unauthenticated visitor navigating to a protected route is redirected to /login", async ({
    page,
  }) => {
    await resetDatabase();
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });

  test("authenticated Member visiting /login is redirected to the Trip list", async ({
    page,
    authedMember,
  }) => {
    expect(authedMember.email).toBe("member@example.com");
    await page.goto("/login");
    await expect(page).toHaveURL(/\/$/);
  });

  test("authenticated Member can log out from the user menu, clearing the session and redirecting to /login", async ({
    page,
    authedMember,
  }) => {
    expect(authedMember.email).toBe("member@example.com");
    await expect(page).toHaveURL(/\/$/);

    // Open user menu and click Log out
    await page.getByRole("button", { name: /account|user|profile|menu/i }).or(
      page.locator("header button").last()
    ).click();
    await page.getByRole("button", { name: /log out/i }).click();

    await expect(page).toHaveURL(/\/login/);

    // Verify session is cleared by navigating back to protected route
    await page.goto("/");
    await expect(page).toHaveURL(/\/login/);
  });
});
