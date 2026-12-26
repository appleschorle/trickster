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
  const plays: Record<number, string> = {
    11: "4 of Hearts",
    13: "6 of Spades",
    15: "Joker",
  };

  for (let step = 1; step <= 18; step++) {
    await expect(dialog.getByText(`Step ${step} of 18`)).toBeVisible();
    if (step === 7) await spades.click();
    else if (step === 8) {
      await dialog.getByRole("spinbutton").fill("1");
      await dialog.getByRole("button", { name: "Bid 1" }).click();
    } else if (plays[step]) {
      await dialog
        .getByRole("button", { name: plays[step], exact: true })
        .click();
      await dialog.getByRole("button", { name: /^Play / }).click();
    } else await next.click();
  }

  await expect(dialog.getByText("You're ready to play!")).toBeVisible();
  await expect(done).toBeFocused();
  await expect(dialog.getByText("Round over")).toBeHidden();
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
  await expect(page.getByText("Žingsnis 1/18")).toBeVisible();
  await expect(page.getByText("Tikslas")).toBeVisible();
});

test("tutorial language can be switched from inside the tutorial", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tutorial" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Language" }).click();
  await dialog.getByRole("menuitemradio", { name: "Lietuvių" }).click();
  await expect(dialog.getByText("Tikslas")).toBeVisible();
});
