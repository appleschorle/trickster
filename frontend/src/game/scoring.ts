export function roundPoints(bid: number, tricksWon: number): number {
  return bid === tricksWon ? 20 + 10 * bid : -10 * Math.abs(bid - tricksWon);
}
