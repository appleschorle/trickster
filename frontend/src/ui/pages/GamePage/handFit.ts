export const CARD_RATIO = 0.7;
const MAX_WIDTH = 96;
const MAX_FAN_WIDTH = 64;
const MAX_WIDTH_SHARE = 0.55;
const COMFORTABLE_WIDTH = 48;
const MIN_STEP = 24;
const MIN_TAP = 22;
const GAP = 6;
const EXTRA_ROW_GAIN = 1.1;
const MAX_ROWS = 4;

export type Arrangement = "overlap" | "spread" | "fan";

export interface HandFit {
  cardWidth: number;
  step: number;
  perRow: number;
}

function fitRows(
  width: number,
  height: number,
  count: number,
  rows: number,
  arrangement: Arrangement,
): HandFit {
  const perRow = Math.ceil(count / rows);
  const gaps = perRow - 1;
  const widest =
    arrangement === "fan"
      ? MAX_FAN_WIDTH
      : Math.max(MAX_WIDTH, height * MAX_WIDTH_SHARE);
  const rowHeight = (height - (rows - 1) * GAP) / rows;
  const tallest = Math.max(1, Math.min(widest, rowHeight * CARD_RATIO));
  if (arrangement === "spread") {
    const cardWidth = Math.max(
      1,
      Math.min(tallest, (width - gaps * GAP) / perRow),
    );
    return { cardWidth, step: cardWidth + GAP, perRow };
  }
  const cardWidth = Math.min(
    tallest,
    Math.max(width - gaps * MIN_STEP, COMFORTABLE_WIDTH),
  );
  const natural =
    arrangement === "overlap"
      ? Math.max(cardWidth / 2, MIN_STEP)
      : cardWidth + GAP;
  const step = gaps ? Math.min(natural, (width - cardWidth) / gaps) : natural;
  return { cardWidth, step: Math.max(1, step), perRow };
}

const visibleArea = ({ cardWidth, step }: HandFit) =>
  Math.min(step, cardWidth) * cardWidth;

export function fitHand(
  width: number,
  height: number,
  count: number,
  arrangement: Arrangement,
): HandFit {
  const fits = Array.from({ length: MAX_ROWS }, (_, i) =>
    fitRows(width, height, Math.max(count, 1), i + 1, arrangement),
  );
  const tappable = fits.filter(({ step }) => step >= MIN_TAP);
  return (tappable.length ? tappable : fits).reduce((a, b) =>
    visibleArea(b) > visibleArea(a) * EXTRA_ROW_GAIN ? b : a,
  );
}
