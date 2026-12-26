import { expect, test, type Page } from "@playwright/test";

const PHONE = { width: 390, height: 844 };

async function expectNoHorizontalOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    )
    .toBeLessThanOrEqual(0);
}

async function playUntilRoundEnds(page: Page) {
  const results = page.getByRole("list", { name: "Round 1 results" });
  const bid = page.getByRole("button", { name: /^Bid \d+$/ });
  const trump = page.getByRole("button", {
    name: /^(Clubs|Diamonds|Hearts|Spades)$/,
  });
  const card = page.locator(".hand-card:enabled");
  const play = page.getByRole("button", { name: /^Play / });

  await expect(async () => {
    if (await bid.isVisible()) await bid.click();
    else if (await trump.first().isVisible()) await trump.first().click();
    else if ((await play.count()) && (await play.isEnabled()))
      await play.click();
    else if (await card.count()) await card.first().click();
    await expect(results).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 40_000 });
}

test("lobby to the end of a round", async ({ page }, testInfo) => {
  const problems: string[] = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // WebKit reports the page CSP against its built-in SVG stylesheet when it
    // draws the data: SVG textures; they still render.
    const benign = message.text().startsWith("Refused to apply a stylesheet");
    if (message.type() === "error" && !benign) problems.push(message.text());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { name: "TRICKSTER" })).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const toggleTheme = page.getByRole("button", {
    name: /^Switch to \w+ theme$/,
  });
  const before = await toggleTheme.getAttribute("aria-label");
  await toggleTheme.click();
  await expect(toggleTheme).not.toHaveAttribute("aria-label", before!);

  await page.getByRole("button", { name: "Rules" }).click();
  await expect(
    page.getByRole("heading", { name: "How to play" }),
  ).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Back" }).click();

  await page.getByRole("button", { name: "Turn music on" }).click();
  await expect(
    page.getByRole("button", { name: "Turn music off" }),
  ).toBeVisible();

  await page.getByLabel("Your name").first().fill("Ada");
  await page.getByRole("button", { name: "Create game" }).click();
  await expect(page.getByRole("heading", { name: "Players" })).toBeVisible();
  for (let bots = 0; bots < 3; bots++)
    await page.getByRole("button", { name: "Add bot" }).click();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Start game" }).click();

  await playUntilRoundEnds(page);

  await page.screenshot({
    path: testInfo.outputPath("game.png"),
    fullPage: true,
  });
  await expectNoHorizontalOverflow(page);
  await page.setViewportSize(PHONE);
  await expectNoHorizontalOverflow(page);
  await page.screenshot({
    path: testInfo.outputPath("game-phone.png"),
    fullPage: true,
  });

  expect(problems).toEqual([]);
});

test("music follows the skin and loads only when on", async ({ page }) => {
  const tracks: string[] = [];
  page.on("request", (request) => {
    const file = new URL(request.url()).pathname.match(/\/music\/(.+)$/);
    if (file && !tracks.includes(file[1])) tracks.push(file[1]);
  });
  const christmas = /^(deck-the-halls-piano|jingle-bells-calm)\.mp3$/;
  const skin = page.getByRole("button", { name: /^Christmas skin/ });

  await page.goto("/");
  await skin.click();
  await expect(page.locator("html")).toHaveAttribute("data-skin", "christmas");
  await expect(skin).toHaveAttribute("aria-pressed", "true");
  await page.waitForTimeout(500);
  expect(tracks).toEqual([]);

  await page.getByRole("button", { name: "Turn music on" }).click();
  await expect.poll(() => tracks.length).toBe(1);
  expect(tracks[0]).toMatch(christmas);

  await skin.click();
  await expect.poll(() => tracks.length).toBe(2);
  expect(tracks[1]).not.toMatch(christmas);
});
