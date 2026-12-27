import { expect, test, type Locator } from "@playwright/test";

const NEXT = /^(Next step|Now let's try it ourselves)$/;

test("tutorial plays through to the closing screen and returns to the lobby", async ({
  page,
}) => {
  await page.goto("/");
  const open = page.getByRole("button", { name: "Tutorial" });
  await open.click();

  const dialog = page.getByRole("dialog");
  const done = dialog.getByRole("button", { name: "Start playing" });
  const next = dialog.getByRole("button", { name: NEXT });
  const spades = dialog.getByRole("button", { name: "Spades", exact: true });
  const plays: Record<number, string> = {
    8: "4 of Hearts",
    10: "6 of Spades",
    11: "Joker",
  };

  for (let step = 1; step <= 13; step++) {
    await expect(dialog.getByText(`Step ${step} of 13`)).toBeVisible();
    const acting = step === 6 || step === 7 || step in plays;
    await expect(
      dialog.getByText(acting ? "Your turn" : "Explanation").first(),
    ).toBeVisible();
    await expect(next).toHaveCount(acting ? 0 : 1);
    if (step === 6) await spades.click();
    else if (step === 7) {
      await dialog.getByRole("spinbutton").fill("1");
      await dialog.getByRole("button", { name: "Bid 1" }).click();
    } else if (plays[step]) {
      await dialog
        .getByRole("button", { name: plays[step], exact: true })
        .click();
      await dialog.getByRole("button", { name: /^Play / }).click();
    } else {
      await expect(next).toHaveText(
        step === 5 ? "Now let's try it ourselves" : "Next step",
      );
      await next.click();
    }
  }

  await expect(
    dialog.getByText("You're ready to play. Have fun!"),
  ).toBeVisible();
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
  await expect(page.getByText("Žingsnis 1/13")).toBeVisible();
  await expect(page.getByText(/^Žaidimo tikslas/)).toBeVisible();
});

test("tutorial language can be switched from inside the tutorial", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tutorial" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Language" }).click();
  await dialog.getByRole("menuitemradio", { name: "Lietuvių" }).click();
  await expect(dialog.getByText(/^Žaidimo tikslas/)).toBeVisible();
});

test("tutorial spotlight holes sit on what the step talks about", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tutorial" }).click();
  const dialog = page.getByRole("dialog");
  const next = dialog.getByRole("button", { name: NEXT });
  const rings = dialog.locator(
    ".tutorial-spotlight > rect[stroke]:not(.is-out)",
  );
  const card = (name: string) =>
    dialog.getByRole("button", { name, exact: true });
  const lit = async (...targets: Locator[]) =>
    expect(async () => {
      await expect(rings).toHaveCount(targets.length);
      const holes = await Promise.all(
        (await rings.all()).map((ring) => ring.boundingBox()),
      );
      for (const target of targets) {
        const box = (await target.boundingBox())!;
        // The ring is 4px outside the target and its stroke adds up to 2px.
        const near = holes.some(
          (hole) =>
            Math.abs(hole!.x + hole!.width / 2 - box.x - box.width / 2) < 2 &&
            Math.abs(hole!.y + hole!.height / 2 - box.y - box.height / 2) < 2 &&
            Math.abs(hole!.width - box.width - 9.5) < 3 &&
            Math.abs(hole!.height - box.height - 9.5) < 3,
        );
        expect(near, `${target} has no hole`).toBe(true);
      }
    }).toPass();

  await expect(dialog.getByText("Step 1 of 13")).toBeVisible();
  await lit(dialog.locator(".score-sheet"));
  for (let step = 1; step < 3; step++) await next.click();
  await lit(dialog.locator(".hand"));
  await next.click();
  await lit(card("Joker"));
  await next.click();
  await next.click();
  await card("Spades").click();
  await dialog.getByRole("spinbutton").fill("1");
  await dialog.getByRole("button", { name: "Bid 1" }).click();

  await expect(dialog.getByText("Step 8 of 13")).toBeVisible();
  const hearts = card("4 of Hearts");
  const play = dialog.getByRole("button", { name: /^Play / });
  await lit(hearts);
  await card("Joker").click();
  await lit(hearts);
  await hearts.click();
  await lit(play);
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 80 });
  await lit(play);
});

test("tutorial coach keeps one height and lights only the next move", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Tutorial" }).click();
  const dialog = page.getByRole("dialog");
  const coach = dialog.locator(".tutorial-coach");
  const next = dialog.getByRole("button", { name: NEXT });
  const rings = dialog.locator(
    ".tutorial-spotlight > rect[stroke]:not(.is-out)",
  );
  const heights = new Set<number>();
  const measure = async () =>
    heights.add(Math.round((await coach.boundingBox())!.height));
  const onlyLit = async (target: Locator) =>
    expect(async () => {
      await expect(rings).toHaveCount(1);
      const hole = (await rings.boundingBox())!;
      const box = (await target.boundingBox())!;
      expect(
        Math.abs(hole.x + hole.width / 2 - box.x - box.width / 2),
      ).toBeLessThan(2);
      expect(Math.abs(hole.width - box.width - 9.5)).toBeLessThan(3);
      expect(Math.abs(hole.height - box.height - 9.5)).toBeLessThan(3);
    }).toPass();
  const plays: Record<number, string> = {
    8: "4 of Hearts",
    10: "6 of Spades",
    11: "Joker",
  };

  for (let step = 1; step <= 13; step++) {
    await expect(dialog.getByText(`Step ${step} of 13`)).toBeVisible();
    await measure();
    if (step === 6) {
      const spades = dialog.getByRole("button", {
        name: "Spades",
        exact: true,
      });
      await onlyLit(spades);
      await spades.click();
    } else if (step === 7) {
      await onlyLit(dialog.locator(".bid-stepper"));
      await dialog.getByRole("button", { name: "Bid 0" }).click();
      await measure();
      await dialog.getByRole("spinbutton").fill("1");
      await dialog.getByRole("button", { name: "Bid 1" }).click();
    } else if (plays[step]) {
      const card = dialog.getByRole("button", {
        name: plays[step],
        exact: true,
      });
      await onlyLit(card);
      await card.click();
      const play = dialog.getByRole("button", { name: /^Play / });
      await onlyLit(play);
      await play.click();
    } else await next.click();
  }
  await expect(
    dialog.getByRole("button", { name: "Start playing" }),
  ).toBeVisible();
  await measure();
  expect([...heights]).toHaveLength(1);
});
