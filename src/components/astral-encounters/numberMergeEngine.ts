export type MergeDirection = 'left' | 'right' | 'up' | 'down';
export type MergeBoard = number[];
export function moveNumbers(board: readonly number[], direction: MergeDirection): { board: MergeBoard; gained: number; moved: boolean } {
  const next = [...board]; let gained = 0;
  for (let line = 0; line < 4; line++) {
    const indexes = Array.from({ length: 4 }, (_, i) => direction === 'left' ? line * 4 + i : direction === 'right' ? line * 4 + 3 - i : direction === 'up' ? i * 4 + line : (3 - i) * 4 + line);
    const values = indexes.map(i => board[i]).filter(Boolean); const merged: number[] = [];
    for (let i = 0; i < values.length; i++) {
      if (values[i] === values[i + 1]) { const value = values[i] * 2; merged.push(value); gained += value; i++; }
      else merged.push(values[i]);
    }
    indexes.forEach((index, i) => { next[index] = merged[i] ?? 0; });
  }
  return { board: next, gained, moved: next.some((value, i) => value !== board[i]) };
}
export function spawnNumber(board: readonly number[], random = Math.random): MergeBoard {
  const empty = board.flatMap((value, i) => value === 0 ? [i] : []);
  if (!empty.length) return [...board];
  const next = [...board]; next[empty[Math.floor(random() * empty.length)]] = random() < 0.9 ? 2 : 4; return next;
}
export function newMergeBoard(random = Math.random): MergeBoard { return spawnNumber(spawnNumber(Array(16).fill(0), random), random); }
export function hasMergeMoves(board: readonly number[]): boolean {
  return board.includes(0) || board.some((v, i) => (i % 4 < 3 && v === board[i + 1]) || (i < 12 && v === board[i + 4]));
}
