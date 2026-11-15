/** Local decorative preferences only; never tied to scores or habit outcomes. */
export function readMediaHistory(key: string): string[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string').slice(-16) : []; }
  catch { return []; }
}
export function chooseUnplayedMedia(ids: readonly string[], recent: readonly string[], random = Math.random()): string {
  if (!ids.length) throw new Error('An arcade media library must not be empty');
  const valid = recent.filter(id => ids.includes(id));
  const avoid = ids.length > 1 ? valid.slice(-(ids.length - 1)) : [];
  const fresh = ids.filter(id => !avoid.includes(id));
  const candidates = fresh.length ? fresh : ids.filter(id => id !== valid.at(-1));
  const pool = candidates.length ? candidates : ids;
  return pool[Math.min(pool.length - 1, Math.max(0, Math.floor((Number.isFinite(random) ? random : 0) * pool.length)))];
}
export function rememberMedia(key: string, id: string): void {
  try { const recent = readMediaHistory(key); if (recent.at(-1) !== id) localStorage.setItem(key, JSON.stringify([...recent,id].slice(-16))); }
  catch { /* Offline/private storage must never prevent playing. */ }
}
