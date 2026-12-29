/** Exact uniform-baseline probability for a Mines board. This is not a cell ranking. */
export function combination(n: number, k: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(k) || n < 0 || k < 0 || k > n) return 0;
  let value = 1;
  for (let i = 1; i <= k; i++) value = (value * (n - i + 1)) / i;
  return value;
}

export function minesAllSafeProbability(mineCount: number, selectedCount: number): number {
  const boardSize = 25;
  if (!Number.isInteger(mineCount) || mineCount < 0 || mineCount >= boardSize) {
    throw new RangeError("Le nombre de mines doit être compris entre 0 et 24.");
  }
  if (!Number.isInteger(selectedCount) || selectedCount < 0 || selectedCount > boardSize - mineCount) {
    throw new RangeError("Le nombre de cases sélectionnées dépasse les cases disponibles.");
  }
  return combination(boardSize - mineCount, selectedCount) / combination(boardSize, selectedCount);
}
