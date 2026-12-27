import { duration } from "../../../game/format";
import type { GameState } from "../../../game/types";
import { nameFor } from "./roundStats";
import { t } from "../../../i18n";

export function ThinkingTimes({ state }: { state: GameState }) {
  const rows = [...state.thinkingTimes].sort((a, b) => b.totalMs - a.totalMs);
  if (rows.length === 0) return null;
  // Compared as displayed, so equal-looking totals are never told apart.
  const seconds = rows.map((row) => Math.round(row.totalMs / 1000));
  const marked = rows.length > 1 && seconds[0] > seconds[1];

  return (
    <div className="round-summary">
      <h2 id="thinking-title" className="card-title">
        {t("over.thinking")}
      </h2>
      <table
        className="round-table thinking-table"
        aria-labelledby="thinking-title"
      >
        <thead>
          <tr>
            <th scope="col">{t("score.player")}</th>
            <th scope="col">{t("over.total")}</th>
            <th scope="col">{t("over.perMove")}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.playerId}>
              <th scope="row">
                {nameFor(state, row.playerId)}
                {marked && i === 0 && (
                  <span className="thinking-slowest">{t("over.slowest")}</span>
                )}
              </th>
              <td>{duration(row.totalMs)}</td>
              <td>
                {Math.round(row.totalMs / Math.max(row.moves, 1) / 1000)} s
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
