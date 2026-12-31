import { expect, test, type Page } from "@playwright/test";
import type { GamePhase, GameState } from "../src/game/types";
import {
  ace,
  baseState,
  makePlayers,
  makeStandings,
  shuffled,
  suited,
} from "../src/testing/fixtures";

const SCREENS = [
  [360, 560],
  [360, 640],
  [412, 915],
  [740, 360],
  [820, 1180],
  [960, 540],
  [1024, 600],
  [1024, 768],
  [1180, 735],
  [1440, 900],
  [1920, 1080],
];
const TABLES = [
  { players: 3, cards: 20 },
  { players: 4, cards: 1 },
  { players: 6, cards: 10 },
];

function gameState(
  phase: GamePhase,
  { players: count, cards }: { players: number; cards: number },
): GameState {
  const players = makePlayers(count);
  const deck = shuffled(7);
  const plays =
    phase === "playing"
      ? players.slice(1).map(({ id }, seat) => ({
          playerId: id,
          card: suited("Hearts", seat + 1),
        }))
      : [];
  return baseState({
    phase,
    players,
    standings: makeStandings(players, (seat) => ({
      bid: phase === "playing" || (phase === "bidding" && seat) ? 1 : null,
    })),
    roundNumber: cards,
    dealerPlayerId: "p0",
    turnPlayerId: phase === "choosing-trump" ? null : "p0",
    trumpCard:
      cards === 10 && phase !== "choosing-trump"
        ? suited("Spades", 13)
        : ace(0),
    trumpSuit: phase === "choosing-trump" ? null : "Spades",
    hand: deck.slice(0, cards),
    legalCardIds: deck.slice(0, cards).map((card) => card.id),
    currentTrick: {
      leadSuit: plays.length ? "Hearts" : null,
      plays,
      winningCardId: plays.at(-1)?.card.id ?? null,
    },
  });
}

async function openGame(page: Page, layout: string) {
  const sent: unknown[] = [];
  let push: (state: GameState) => void = () => {};
  await page.addInitScript(
    (value) => localStorage.setItem("trickster-hand-layout", value),
    layout,
  );
  await page.route("**/api/session", (route) => route.fulfill({ json: {} }));
  await page.routeWebSocket("**/api/ws", (socket) => {
    socket.onMessage((message) => sent.push(JSON.parse(String(message))));
    push = (state) => socket.send(JSON.stringify({ type: "state", state }));
    push(gameState("choosing-trump", TABLES[0]));
  });
  await page.goto("/");
  await expect(page.locator(".hand-card").first()).toBeVisible();
  return { sent, show: (state: GameState) => push(state) };
}

const measure = (page: Page) =>
  page.evaluate(() => {
    const box = (element: Element) => {
      const { left, top, right, bottom } = element.getBoundingClientRect();
      return [left, top, right, bottom].map(Math.round);
    };
    const all = (selector: string) =>
      [...document.querySelectorAll(selector)].map(box);
    const inside = (outer: string, inner: string) => {
      const [left, top, right, bottom] = all(outer)[0];
      return all(inner).every(
        (b) =>
          b[0] >= left - 1 &&
          b[1] >= top - 1 &&
          b[2] <= right + 1 &&
          b[3] <= bottom + 1,
      );
    };
    const root = document.scrollingElement!;
    return {
      zones: [".table-area", ".table-stage", ".hand", ".hand-row"].map(
        (zone) => all(zone)[0],
      ),
      seats: all(
        document.querySelector(".round-recap")
          ? ".round-recap .trick-seat"
          : ".trick-seat",
      ),
      problems: Object.entries({
        "the page scrolls": root.scrollHeight <= window.innerHeight,
        "the hand leaves the screen":
          all(".hand")[0][3] <= window.innerHeight &&
          all(".hand")[0][2] <= window.innerWidth,
        "the hand covers the table":
          all(".table-area")[0][3] <= all(".hand")[0][1] ||
          all(".table-area")[0][2] <= all(".hand")[0][0],
        "the score sheet or menu scrolls": [
          ...document.querySelectorAll(".game-aside, .phone-panel"),
        ].every(
          (panel) =>
            panel.scrollWidth <= panel.clientWidth &&
            panel.scrollHeight <= panel.clientHeight,
        ),
        "cards leave their zone": inside(".hand-row", ".hand-card"),
        "seats leave the table": inside(".table-area", ".trick-play"),
        "buttons leave the hand": inside(
          ".hand",
          ".play-button, .bid-stepper > *, .suit-options > *",
        ),
      }).flatMap(([problem, ok]) => (ok ? [] : [problem])),
      cardWidth: document.querySelector(".hand-card")!.clientWidth,
    };
  });

for (const [width, height] of SCREENS)
  test.describe(`${width}x${height}`, () => {
    test.use({
      viewport: { width, height },
      contextOptions: { reducedMotion: "reduce" },
    });

    for (const layout of ["overlap", "spread"])
      test(`zones stay put with ${layout} cards`, async ({ page }) => {
        const { show } = await openGame(page, layout);
        const zones = new Set<string>();
        for (const table of TABLES) {
          const seats = new Set<string>();
          for (const phase of [
            "choosing-trump",
            "bidding",
            "playing",
            "round-scored",
          ] as const) {
            show(gameState(phase, table));
            await expect(page.locator(".hand-card")).toHaveCount(table.cards);
            await expect(page.locator(".trick-play")).toHaveCount(
              table.players * (phase === "round-scored" ? 2 : 1),
            );
            await expect(
              page.locator(
                {
                  "choosing-trump": ".suit-options",
                  bidding: ".bid-stepper",
                  playing: ".play-button",
                  "round-scored": ".round-recap",
                }[phase],
              ),
            ).toBeVisible();
            const {
              zones: found,
              seats: taken,
              problems,
            } = await measure(page);
            expect(problems, `${phase} ${JSON.stringify(table)}`).toEqual([]);
            zones.add(JSON.stringify(found));
            seats.add(JSON.stringify(taken));
          }
          expect([...seats]).toHaveLength(1);
        }
        expect([...zones]).toHaveLength(1);
      });

    test("trump and Bid take a tap, and cards keep their size", async ({
      page,
    }) => {
      const { sent, show } = await openGame(page, "spread");
      await page.getByRole("button", { name: "Spades", exact: true }).click();
      expect(sent).toContainEqual({ type: "chooseTrump", suit: "Spades" });
      show(gameState("bidding", TABLES[0]));
      await page.getByRole("button", { name: /^Bid \d+$/ }).click();
      expect(sent).toContainEqual(
        expect.objectContaining({ type: "placeBid" }),
      );

      const playing = gameState("playing", TABLES[0]);
      show(playing);
      await expect(page.locator(".play-button")).toBeVisible();
      const { cardWidth } = await measure(page);
      show({ ...playing, hand: playing.hand.slice(0, 3) });
      await expect(page.locator(".hand-card")).toHaveCount(3);
      expect((await measure(page)).cardWidth).toBe(cardWidth);
    });
  });

test("Scores and Menu take the hand's place on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const { show } = await openGame(page, "overlap");
  show(gameState("bidding", TABLES[2]));
  const hand = page.locator(".hand");
  await expect(hand).toBeInViewport();
  for (const [tab, content] of [
    ["Scores", ".your-round"],
    ["Menu", ".phone-menu .danger-button, .phone-menu .ghost-button"],
  ]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.locator(content).last()).toBeInViewport({ ratio: 1 });
    await expect(hand).not.toBeInViewport();
  }
  await page.getByRole("tab", { name: "Table" }).click();
  await expect(hand).toBeInViewport({ ratio: 1 });
});
