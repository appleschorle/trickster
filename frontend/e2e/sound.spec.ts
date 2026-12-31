import { expect, test } from "@playwright/test";

// Recording a trace counts as a user gesture, which would unlock sound.
test.use({ trace: "off" });

test("a finger tap unlocks music that was left on", async ({
  page,
  browserName,
  hasTouch,
}) => {
  test.skip(browserName !== "chromium" || !hasTouch, "needs raw touch input");

  await page.addInitScript(() => {
    localStorage.setItem(
      "trickster-sound",
      JSON.stringify({ effects: true, music: true }),
    );
    const contexts: AudioContext[] = [];
    const players: HTMLAudioElement[] = [];
    const { AudioContext: RealContext, Audio: RealAudio } = window;
    window.AudioContext = class extends RealContext {
      constructor() {
        super();
        contexts.push(this);
      }
    };
    window.Audio = class extends RealAudio {
      constructor() {
        super();
        players.push(this);
      }
    };
    Object.assign(window, {
      musicIsHeard: () =>
        contexts.some((context) => context.state === "running") &&
        players.some((player) => player.currentTime > 0),
    });
  });
  const input = await page.context().newCDPSession(page);
  await page.goto("/");

  // Locators and page.evaluate() count as a user gesture and would unlock
  // sound themselves, so nothing may touch the page before this tap.
  await input.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: 4, y: 400 }],
  });
  await input.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });

  await expect
    .poll(() =>
      page.evaluate(() =>
        (window as unknown as { musicIsHeard(): boolean }).musicIsHeard(),
      ),
    )
    .toBe(true);
  await expect(
    page.getByRole("button", { name: "Turn music off" }),
  ).toBeVisible();
});
