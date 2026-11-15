export interface AdversaryPortraitSelection { seed: string; index: number }
const MAX_HISTORY = 32;

export function chooseAdversaryVariant(indexes: number[], seed: string, history: AdversaryPortraitSelection[]): number | null {
  const available = [...new Set(indexes)].filter(Number.isFinite).sort((a, b) => a - b);
  if (!available.length) return null;
  const existing = history.find(entry => entry.seed === seed && available.includes(entry.index));
  if (existing) return existing.index;
  const recent = history.filter(entry => available.includes(entry.index)).slice(-Math.max(0, available.length - 1));
  const candidates = available.filter(index => !recent.some(entry => entry.index === index));
  const pool = candidates.length ? candidates : available;
  let hash = 0;
  for (const letter of seed) hash = (hash * 31 + letter.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length];
}

export function readAdversaryPortraitHistory(key: string): AdversaryPortraitSelection[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(saved)) return [];
    return saved.filter((entry): entry is AdversaryPortraitSelection =>
      !!entry && typeof entry.seed === 'string' && Number.isInteger(entry.index)).slice(-MAX_HISTORY);
  } catch { return []; }
}

export function rememberAdversaryPortrait(key: string, seed: string, index: number): void {
  try {
    const history = readAdversaryPortraitHistory(key);
    if (history.some(entry => entry.seed === seed && entry.index === index)) return;
    localStorage.setItem(key, JSON.stringify([...history.filter(entry => entry.seed !== seed), {seed, index}].slice(-MAX_HISTORY)));
  } catch { /* Storage may be unavailable; deterministic selection still works. */ }
}
