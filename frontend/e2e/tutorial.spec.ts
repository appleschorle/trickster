import { expect, test } from "@playwright/test";

test("tutorial plays through to the closing screen and returns to the lobby", async ({
  page,
}) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "Tutorial" });
  await open.click();

  const dialog = page.getByRole("dialog");
  const done = dialog.getByRole("button", { name: "Start playing" });
  const next = dialog.getByRole("button", { name: "Next step" });
  const spades = dialog.getByRole("button", { name: "Spades", exact: true });
  const bid = dialog.getByRole("spinbutton");
  const card = dialog.locator(".hand-card:enabled").first();

  await expect(async () => {
    if (await done.isVisible()) return;
    const fast = { timeout: 500 };
    if (await next.isVisible()) await next.click(fast);
    else if (await spades.isVisible()) await spades.click(fast);
    else if (await bid.isVisible()) {
      await bid.fill("1", fast);
      await dialog.getByRole("button", { name: "Bid 1" }).click(fast);
    } else {
      await card.click(fast);
      await dialog.getByRole("button", { name: /^Play / }).click(fast);
    }
    await expect(done).toBeVisible({ timeout: 300 });
  }).toPass({ timeout: 45_000 });

  await expect(dialog.getByText("You're ready to play!")).toBeVisible();
  await expect(done).toBeFocused();
  await expect(dialog.getByRole("button", { name: "Restart" })).toBeEnabled();
  await done.click();
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
});

test("tutorial follows the saved language", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("trickster-language", "lt"),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Mokymas" }).click();
  await expect(page.getByText("1 žingsnis iš 18")).toBeVisible();
  await expect(page.getByText("Tikslas")).toBeVisible();
});
