import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { baseState, makePlayers } from "../../../testing/fixtures";
import { ThinkingTimes } from "./ThinkingTimes";

function render(...totals: number[]) {
  const players = makePlayers(totals.length, () => ({ name: "Sam" }));
  const state = baseState({
    players,
    thinkingTimes: totals.map((totalMs, seat) => ({
      playerId: players[seat].id,
      totalMs,
      moves: 10,
    })),
  });
  return renderToStaticMarkup(
    <ThinkingTimes state={state} order={players.map((player) => player.id)} />,
  );
}

const rows = (html: string) => html.split("<tbody>")[1].split("</tr>");

it("marks only the slowest player, told apart by id rather than name", () => {
  const [first, second, third] = rows(render(60_000, 90_000, 30_000));
  expect(second).toContain("slowest");
  expect(first + third).not.toContain("slowest");
  expect(second).toContain("<td>1:30</td><td>9 s</td>");
});

it("marks nobody on a tie", () => {
  expect(render(90_000, 90_200, 30_000)).not.toContain("slowest");
});

it("marks nobody when only one human played", () => {
  expect(render(90_000)).not.toContain("slowest");
});
