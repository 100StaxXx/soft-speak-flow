import wordsUrl from '@/data/arcade/english-words.txt?url';
import { canSpell } from './wordPuzzles';
let dictionary: Set<string> | null = null;
let pending: Promise<void> | null = null;
export const isDictionaryReady = () => dictionary !== null;
export const dictionarySize = () => dictionary?.size ?? 0;
/** Packaged with iOS, cached once in memory, and loaded only for Word Connect. */
export function loadWordDictionary(): Promise<void> {
  if (dictionary) return Promise.resolve();
  if (pending) return pending;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  pending = fetch(wordsUrl, { signal: controller.signal }).then(async response => {
    if (!response.ok) throw new Error('Dictionary unavailable');
    const text = await response.text();
    const words = text.trim().split('\n');
    if (words.length < 270000 || words.some(word => !/^[A-Z]+$/.test(word))) throw new Error('Dictionary incomplete');
    dictionary = new Set(words);
  }).finally(() => { clearTimeout(timeout); pending = null; });
  return pending;
}
export function isDictionaryWord(value: string, letters: readonly string[]): boolean {
  const word = value.trim().toUpperCase();
  return word.length >= 2 && /^[A-Z]+$/.test(word) && !!dictionary?.has(word) && canSpell(word, letters);
}
