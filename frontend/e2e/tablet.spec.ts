import { expect, test, type Page } from "@playwright/test";
import type { GameState } from "../src/game/types";
import { ace, baseState, makePlayers, shuffled } from "../src/testing/fixtures";

type HandLayout = "overlap" | "spread";

const CASES: {
  width: number;
  height: number;
  layout: HandLayout;
  players: number;
  cards: number;
}[] = [
  { width: 1180, height: 735, layout: "spread", players: 4, cards: 10 },
  { width: 1180, height: 820, layout: "spread", players: 4, cards: 12 },
  { width: 1024, height: 768, layout: "overlap", players: 3, cards: 20 },
  { width: 1024, height: 768, layout: "overlap", players: 6, cards: 10 },
];

async function openGame(page: Page, state: GameState, layout: HandLayout) {
  const sent: unknown[] = [];
  await page.addInitScript(
    (value) => localStorage.setItem("trickster-hand-layout", value),
    layout,
  );
  await page.route("**/api/session", (route) => route.fulfill({ json: {} }));
  await page.routeWebSocket("**/api/ws", (socket) => {
    socket.onMessage((message) => sent.push(JSON.parse(String(message))));
    socket.send(JSON.stringify({ type: "state", state }));
  });
  await page.goto("/");
  return sent;
}

for (const { width, height, layout, players, cards } of CASES) {
  test.describe(`${width}x${height}, ${players} players, ${cards} ${layout} cards`, () => {
    test.use({ viewport: { width, height } });

    const dealt = {
      players: makePlayers(players),
      roundNumber: cards,
      dealerPlayerId: "p0",
      turnPlayerId: "p0",
      trumpCard: ace(0),
      hand: shuffled(7).slice(0, cards),
    };

    test("the trump buttons are not covered by the hand", async ({ page }) => {
      const state = baseState({ ...dealt, phase: "choosing-trump" });
      const sent = await openGame(page, state, layout);
      const spades = page.getByRole("button", { name: "Spades", exact: true });
      await expect(spades).toBeInViewport({ ratio: 1 });
      await spades.click();
      expect(sent).toContainEqual({ type: "chooseTrump", suit: "Spades" });
    });

    test("the Bid button is not covered by the hand", async ({ page }) => {
      const state = baseState({
        ...dealt,
        phase: "bidding",
        trumpSuit: "Spades",
      });
      const sent = await openGame(page, state, layout);
      const bid = page.getByRole("button", { name: /^Bid \d+$/ });
      await expect(bid).toBeInViewport({ ratio: 1 });
      await bid.click();
      expect(sent).toContainEqual(
        expect.objectContaining({ type: "placeBid" }),
      );
    });
  });
}
