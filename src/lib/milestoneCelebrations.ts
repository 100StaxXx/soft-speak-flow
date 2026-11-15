import type { LevelRecap, LevelRecapReference } from "./levelRecap";
export type MilestoneCelebration = {
  id: string;
  userId: string;
  kind: 'level' | 'campaign';
  title: string;
  description: string;
  imageUrl?: string | null;
  level?: number;
  previousLevel?: number;
  unlockMessage?: string;
  recapReference?: LevelRecapReference;
  recap?: LevelRecap;
};

// Buffer events even before the lazy global presenter mounts. Never infer rewards
// from query hydration: only confirmed mutations can enqueue a celebration.
let queue: readonly MilestoneCelebration[] = [];
const seen = new Set<string>();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(listener => listener());
export const milestoneCelebrations = {
  subscribe(listener: () => void) { listeners.add(listener); return () => { listeners.delete(listener); }; },
  getSnapshot: () => queue,
  enqueue(event: MilestoneCelebration) {
    const key = `${event.userId}:${event.id}`;
    if (seen.has(key)) return;
    if (event.kind === 'level' && (!Number.isInteger(event.level) || event.level! <= (event.previousLevel ?? event.level!))) return;
    seen.add(key);
    // Bound memory without dropping celebrations still awaiting acknowledgment.
    if (seen.size > 500) seen.delete(seen.values().next().value!);
    queue = [...queue, event];
    emit();
  },
  dismiss(userId: string, id: string) {
    queue = queue.filter(event => event.userId !== userId || event.id !== id);
    emit();
  },
  retainUser(userId: string | undefined) {
    const next = queue.filter(event => event.userId === userId);
    if (next.length !== queue.length) { queue = next; emit(); }
  },
};
