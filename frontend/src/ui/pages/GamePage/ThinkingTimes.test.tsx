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
  return renderToStaticMarkup(<ThinkingTimes state={state} />);
}

const rows = (html: string) => html.split("<tbody>")[1].split("</tr>");

it("lists the slowest player first and marks only them", () => {
  const [first, second, third] = rows(render(60_000, 90_000, 30_000));
  expect(first).toContain("<td>1:30</td><td>9 s</td>");
  expect(second).toContain("<td>1:00</td>");
  expect(third).toContain("<td>0:30</td>");
  expect(first).toContain("slowest");
  expect(second + third).not.toContain("slowest");
});

it("marks nobody on a tie", () => {
  expect(render(90_000, 90_200, 30_000)).not.toContain("slowest");
});

it("marks nobody when only one human played", () => {
  expect(render(90_000)).not.toContain("slowest");
});
