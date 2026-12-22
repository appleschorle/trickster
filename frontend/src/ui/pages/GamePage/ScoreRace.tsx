import { useEffect, useId, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import type { GameState } from "../../../game/types";
import { nameFor } from "./roundStats";
import "./scoreRace.css";

interface Series {
  id: string;
  name: string;
  isSelf: boolean;
  slot: number;
  totals: number[];
  points: number[];
}

interface LeadSpell {
  leaders: Series[];
  from: number;
  to: number;
}

const MARGIN_TOP = 14;
const MARGIN_RIGHT = 14;
const STRIP_GAP = 14;
const STRIP_HEIGHT = 8;
const LABEL_GAP = 16;
const MIN_LABEL_SPACING = 15;
const MAX_LABEL_CHARS = 10;

function signed(points: number): string {
  return points > 0 ? `+${points}` : points < 0 ? `−${-points}` : "0";
}

function score(points: number): string {
  return points < 0 ? `−${-points}` : `${points}`;
}

function joinNames(names: string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function roundRange(spell: LeadSpell): string {
  return spell.from === spell.to
    ? `round ${spell.from}`
    : `rounds ${spell.from}–${spell.to}`;
}

function shortName(name: string): string {
  return name.length > MAX_LABEL_CHARS
    ? `${name.slice(0, MAX_LABEL_CHARS - 1)}…`
    : name;
}

function raceSeries(state: GameState): Series[] {
  const ordered = [...state.players].sort(
    (a, b) =>
      Number(b.id === state.selfPlayerId) - Number(a.id === state.selfPlayerId),
  );
  return ordered.map((player, slot) => {
    const points =
      state.standings[player.id]?.rounds.map((round) => round.points) ?? [];
    const totals = [0];
    for (const p of points) totals.push(totals[totals.length - 1] + p);
    return {
      id: player.id,
      name: nameFor(state, player.id),
      isSelf: player.id === state.selfPlayerId,
      slot,
      totals,
      points,
    };
  });
}

function leadersAt(series: Series[], round: number): Series[] {
  const best = Math.max(...series.map((s) => s.totals[round] ?? -Infinity));
  return series.filter((s) => s.totals[round] === best);
}

function leadSpells(series: Series[], rounds: number): LeadSpell[] {
  const spells: LeadSpell[] = [];
  for (let round = 1; round <= rounds; round++) {
    const leaders = leadersAt(series, round);
    const last = spells[spells.length - 1];
    const same =
      last &&
      last.leaders.length === leaders.length &&
      last.leaders.every((s, i) => s === leaders[i]);
    if (same) last.to = round;
    else spells.push({ leaders, from: round, to: round });
  }
  return spells;
}

function spellSentence(spell: LeadSpell): string {
  const names = joinNames(spell.leaders.map((s) => s.name));
  return spell.leaders.length > 1
    ? `${names} were tied for the lead after ${roundRange(spell)}.`
    : `${names} led after ${roundRange(spell)}.`;
}

function headline(spells: LeadSpell[]): string {
  if (spells.length === 1 && spells[0].leaders.length === 1)
    return `${spells[0].leaders[0].name} led from start to finish`;
  const changes = spells.length - 1;
  return changes === 1
    ? "The lead changed once"
    : `The lead changed ${changes} times`;
}

function niceTicks(lo: number, hi: number, count: number): number[] {
  const raw = (hi - lo) / count;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (
    let v = Math.floor(lo / step) * step;
    v <= Math.ceil(hi / step) * step + step / 2;
    v += step
  )
    ticks.push(v);
  return ticks;
}

function xTicks(rounds: number, spacing: number): number[] {
  const every = [1, 2, 5, 10].find((step) => spacing * step >= 26) ?? 10;
  const ticks = Array.from(
    { length: Math.floor(rounds / every) + 1 },
    (_, i) => i * every,
  );
  if (ticks[ticks.length - 1] !== rounds) {
    if (rounds - ticks[ticks.length - 1] < every * 0.6) ticks.pop();
    ticks.push(rounds);
  }
  return ticks;
}

function seriesColor(series: Series): string {
  return `var(--race-${series.slot + 1})`;
}

function useWidth<T extends HTMLElement>(fallback: number) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setWidth(Math.max(240, Math.round(entry.contentRect.width))),
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

export function ScoreRace({ state }: { state: GameState }) {
  const [frameRef, width] = useWidth<HTMLDivElement>(560);
  const [active, setActive] = useState<number | null>(null);
  const titleId = useId();
  const summaryId = useId();

  const series = raceSeries(state);
  const rounds = Math.max(0, ...series.map((s) => s.totals.length - 1));
  if (rounds === 0 || series.length === 0) return null;

  const spells = leadSpells(series, rounds);
  const summary = `${headline(spells)}. ${spells.map(spellSentence).join(" ")}`;

  const all = series.flatMap((s) => s.totals);
  const yTicks = niceTicks(
    Math.min(0, ...all),
    Math.max(10, ...all),
    width < 480 ? 4 : 5,
  );
  const yMin = yTicks[0];
  const yMax = yTicks[yTicks.length - 1];

  const height = width < 480 ? 230 : 280;
  const left = Math.max(40, ...yTicks.map((t) => score(t).length * 7 + 12));
  const plotBottom = height - (STRIP_GAP + STRIP_HEIGHT + LABEL_GAP + 14);
  const y = (v: number) =>
    MARGIN_TOP + ((yMax - v) / (yMax - yMin)) * (plotBottom - MARGIN_TOP);

  const ends = series
    .map((s) => ({ s, y: y(s.totals[s.totals.length - 1]) }))
    .sort((a, b) => a.y - b.y);
  const directLabels =
    series.length <= 4 &&
    width >= 420 &&
    ends.every(
      (end, i) => i === 0 || end.y - ends[i - 1].y >= MIN_LABEL_SPACING,
    );
  const labelWidth = directLabels
    ? Math.max(...series.map((s) => shortName(s.name).length * 7)) + 12
    : 0;
  const right = width - MARGIN_RIGHT - labelWidth;
  const x = (round: number) => left + (round / rounds) * (right - left);
  const spacing = (right - left) / rounds;

  const stripTop = plotBottom + STRIP_GAP;
  const labelBaseline = stripTop + STRIP_HEIGHT + LABEL_GAP;
  const drawOrder = [...series].sort(
    (a, b) => Number(a.isSelf) - Number(b.isSelf),
  );
  const path = (s: Series) =>
    s.totals
      .map(
        (v, r) => `${r === 0 ? "M" : "L"}${x(r).toFixed(1)},${y(v).toFixed(1)}`,
      )
      .join("");

  const roundAt = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    setActive(Math.min(rounds, Math.max(0, Math.round((px - left) / spacing))));
  };

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const current = active ?? rounds;
    const next =
      event.key === "ArrowLeft"
        ? current - 1
        : event.key === "ArrowRight"
          ? current + 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? rounds
              : null;
    if (next === null) return;
    event.preventDefault();
    setActive(Math.min(rounds, Math.max(0, next)));
  };

  const activeRows =
    active === null
      ? []
      : [...series].sort((a, b) => b.totals[active] - a.totals[active]);
  const activeText =
    active === null
      ? ""
      : `${active === 0 ? "Start" : `Round ${active}`}: ${activeRows.map((s) => `${s.name} ${score(s.totals[active])}`).join(", ")}`;

  return (
    <figure className="score-race">
      <header className="score-race-head">
        <h2 id={titleId} className="card-title">
          Score race
        </h2>
        <p className="muted small">{headline(spells)}</p>
      </header>

      <ul className="score-race-legend">
        {series.map((s) => (
          <li key={s.id} className={s.isSelf ? "is-self" : undefined}>
            <span
              className="score-race-key"
              style={{ background: seriesColor(s) }}
            />
            {s.name}
          </li>
        ))}
        <li className="score-race-legend-lead">
          <span className="score-race-key is-strip" />
          Leader after each round
        </li>
      </ul>

      <div ref={frameRef} className="score-race-frame">
        <svg
          className="score-race-chart"
          viewBox={`0 0 ${width} ${height}`}
          width="100%"
          role="group"
          aria-labelledby={titleId}
          aria-describedby={summaryId}
          tabIndex={0}
          onPointerMove={roundAt}
          onPointerDown={roundAt}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((current) => current ?? rounds)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          <g aria-hidden="true">
            {yTicks.map((tick) => (
              <g key={tick}>
                <line
                  className={tick === 0 ? "score-race-zero" : "score-race-grid"}
                  x1={left}
                  x2={right}
                  y1={y(tick)}
                  y2={y(tick)}
                />
                <text
                  className="score-race-tick"
                  x={left - 8}
                  y={y(tick)}
                  dy="0.32em"
                  textAnchor="end"
                >
                  {score(tick)}
                </text>
              </g>
            ))}

            {active !== null && (
              <line
                className="score-race-crosshair"
                x1={x(active)}
                x2={x(active)}
                y1={MARGIN_TOP}
                y2={stripTop + STRIP_HEIGHT}
              />
            )}

            {drawOrder.map((s) => (
              <path
                key={s.id}
                d={path(s)}
                className={`score-race-line${s.isSelf ? " is-self" : ""}`}
                style={{ stroke: seriesColor(s) }}
              />
            ))}

            {Array.from({ length: rounds }, (_, i) => i + 1).map((round) =>
              leadersAt(series, round).map((s) => (
                <circle
                  key={`${round}-${s.id}`}
                  className="score-race-dot"
                  cx={x(round)}
                  cy={y(s.totals[round])}
                  r={round === rounds ? 5 : 3.5}
                  style={{ fill: seriesColor(s) }}
                />
              )),
            )}

            {active !== null &&
              series.map((s) => (
                <circle
                  key={s.id}
                  className="score-race-dot"
                  cx={x(active)}
                  cy={y(s.totals[active])}
                  r={4.5}
                  style={{ fill: seriesColor(s) }}
                />
              ))}

            {directLabels &&
              series.map((s) => (
                <text
                  key={s.id}
                  className={`score-race-end${s.isSelf ? " is-self" : ""}`}
                  x={right + 10}
                  y={y(s.totals[rounds])}
                  dy="0.32em"
                >
                  {shortName(s.name)}
                </text>
              ))}

            {Array.from({ length: rounds }, (_, i) => i + 1).map((round) => {
              const leaders = leadersAt(series, round);
              const band = STRIP_HEIGHT / leaders.length;
              return leaders.map((s, i) => (
                <rect
                  key={`${round}-${s.id}`}
                  x={x(round - 1) + 1}
                  y={stripTop + i * band}
                  width={Math.max(1, spacing - 2)}
                  height={band}
                  rx={leaders.length === 1 ? 2 : 0}
                  style={{ fill: seriesColor(s) }}
                />
              ));
            })}

            <text
              className="score-race-axis-name"
              x={left - 8}
              y={stripTop + STRIP_HEIGHT / 2}
              dy="0.32em"
              textAnchor="end"
            >
              Lead
            </text>
            <text
              className="score-race-axis-name"
              x={left - 8}
              y={labelBaseline}
              textAnchor="end"
            >
              Round
            </text>
            {xTicks(rounds, spacing).map((round) => (
              <text
                key={round}
                className={`score-race-tick${round === active ? " is-active" : ""}`}
                x={x(round)}
                y={labelBaseline}
                textAnchor="middle"
              >
                {round}
              </text>
            ))}
          </g>
        </svg>

        {active !== null && (
          <div
            className={`score-race-tooltip${x(active) > width / 2 ? " is-left" : ""}`}
            style={{ left: `${(x(active) / width) * 100}%` }}
            aria-hidden="true"
          >
            <p className="score-race-tooltip-title">
              {active === 0 ? "Start" : `After round ${active}`}
            </p>
            <ul>
              {activeRows.map((s) => (
                <li key={s.id} className={s.isSelf ? "is-self" : undefined}>
                  <span
                    className="score-race-key"
                    style={{ background: seriesColor(s) }}
                  />
                  <strong>{score(s.totals[active])}</strong>
                  <span className="score-race-tooltip-name">{s.name}</span>
                  {active > 0 && (
                    <span
                      className={`score-race-tooltip-delta ${s.points[active - 1] > 0 ? "is-hit" : "is-miss"}`}
                    >
                      {signed(s.points[active - 1])}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p id={summaryId} className="score-race-sr">
        {summary}
      </p>
      <p className="score-race-sr" aria-live="polite">
        {activeText}
      </p>
      <table
        className="score-race-sr"
        aria-label="Total score after each round"
      >
        <thead>
          <tr>
            <th scope="col">Round</th>
            {series.map((s) => (
              <th key={s.id} scope="col">
                {s.name}
              </th>
            ))}
            <th scope="col">Leader</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rounds }, (_, i) => i + 1).map((round) => (
            <tr key={round}>
              <th scope="row">{round}</th>
              {series.map((s) => (
                <td key={s.id}>{score(s.totals[round])}</td>
              ))}
              <td>{joinNames(leadersAt(series, round).map((s) => s.name))}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
