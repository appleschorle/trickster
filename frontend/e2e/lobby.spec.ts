import { expect, test } from "@playwright/test";

test("the host removes a guest from the waiting room", async ({
  page: host,
  browser,
  baseURL,
  viewport,
}) => {
  await host.goto("/");
  await host.getByLabel("Your name").first().fill("Ada");
  await host.getByRole("button", { name: "Create game" }).click();
  const code = await host.locator(".game-code").innerText();

  const context = await browser.newContext({ baseURL, viewport });
  const guest = await context.newPage();
  await guest.goto(`/?table=${code}`);
  await guest.locator("input:not(.code-input):visible").fill("Bea");
  await guest.getByRole("button", { name: "Join game" }).click();
  await expect(guest.getByRole("heading", { name: "Players" })).toBeVisible();
  await expect(guest.getByRole("button", { name: /^Remove/ })).toHaveCount(0);

  const remove = host.getByRole("button", { name: "Remove Bea" });
  const question = host.getByRole("group", {
    name: "Remove Bea from the game?",
  });
  await remove.click();
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(question).toBeHidden();
  await expect(remove).toBeFocused();

  await remove.click();
  await question.getByRole("button", { name: "Remove" }).click();
  await expect(remove).toHaveCount(0);
  const notice = guest.getByText("The host removed you from the game.");
  await expect(notice).toBeVisible();

  await guest.reload();
  await expect(
    guest.getByRole("button", { name: "Create game" }),
  ).toBeVisible();
  await expect(guest.getByRole("heading", { name: "Players" })).toHaveCount(0);
  await expect(host.getByText("Bea")).toHaveCount(0);
  await context.close();
});
