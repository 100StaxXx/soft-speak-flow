import { getProgressionTier, type ProgressionTier } from './progression';

type EvolutionCopy = { anticipation: string; title: string; messages: readonly [string, string, string] };
export const EVOLUTION_CELEBRATION_COPY: Record<Exclude<ProgressionTier, 'egg'>, EvolutionCopy> = {
  hatchling: { anticipation: 'A small beginning', title: 'Hello, little one', messages: [
    'A first breath. A familiar face. Your journey together begins.',
    'The shell opens, and a new companion finds you waiting.',
    'Small steps. Bright eyes. A whole world to discover together.',
  ] },
  initiate: { anticipation: 'Finding their footing', title: 'Growing together', messages: [
    'Those first small steps have become something you can see.',
    'A little braver. A little stronger. Still right beside you.',
    'Your companion is finding their strength, one step with you at a time.',
  ] },
  awakened: { anticipation: 'Something deeper stirs', title: 'A spark awakens', messages: [
    'A strength that was always there is beginning to shine.',
    'Your companion stands a little taller. You have both come a long way.',
    'A new light, a familiar friend. Another chapter opens for you both.',
  ] },
  guardian: { anticipation: 'Strength takes shape', title: 'By your side', messages: [
    'Once small enough to shelter. Now strong enough to stand beside you.',
    'The companion you welcomed has become a presence you can lean on.',
    'A steadier presence. A stronger form. Your companion keeps growing with you.',
  ] },
  champion: { anticipation: 'The journey leaves its mark', title: 'Strength, earned', messages: [
    'So many small steps. Now their strength tells the story.',
    'There is quiet courage in returning. Your companion wears it well.',
    'This strength began with a small choice to keep going.',
  ] },
  mythic: { anticipation: 'A familiar wonder', title: 'Beyond the ordinary', messages: [
    'An extraordinary form. Still the same companion who began beside you.',
    'What once fit inside an egg now feels like a living legend.',
    'The little beginning is still there, beneath all this wonder.',
  ] },
  ascended: { anticipation: 'Every chapter shines', title: 'Look how far', messages: [
    'From a fragile beginning to this. Every chapter brought you here.',
    'Their fullest form. Your shared story still has room to grow.',
    'All that growth, held in one familiar companion. The journey continues.',
  ] },
};
const safeLevel = (level: number) => Number.isFinite(level) ? Math.max(0, Math.floor(level)) : 0;
const seedNumber = (seed: string) => Array.from(seed).reduce((hash, char) => (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0, 0);
export function getEvolutionCelebrationCopy(level: number, seed = '') {
  const tier = getProgressionTier(safeLevel(level));
  const copy = EVOLUTION_CELEBRATION_COPY[tier === 'egg' ? 'hatchling' : tier];
  return { anticipation: copy.anticipation, title: copy.title, description: copy.messages[(seedNumber(seed) + safeLevel(level)) % copy.messages.length] };
}
export function getLevelCelebrationMessage(level: number, name: string, seed: string) {
  const messages = [
    `${name} is growing with you. Another step, together.`,
    `Small steps add up. ${name} has something to show for yours.`,
    `A little stronger, a little further. Onward with ${name}.`,
    `A new level for ${name}. A moment to enjoy how far you’ve come.`,
  ];
  return messages[(seedNumber(seed) + safeLevel(level)) % messages.length];
}
