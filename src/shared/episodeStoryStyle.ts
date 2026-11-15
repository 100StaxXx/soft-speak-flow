/** The onboarding choices remain distinct throughout Episode generation. */
export const EPISODE_STORY_STYLES = [
  { value: 'soft_gentle', label: 'Soft & Gentle', direction: 'Use tender, restorative pacing, intimate discoveries, comforting sensory detail and small acts of care. Keep complications low-stakes.' },
  { value: 'epic_adventure', label: 'Epic Adventure', direction: 'Use cinematic discoveries, purposeful action, bold imagery and heroic momentum. Give a manageable obstacle a satisfying, concrete payoff; keep quiet days meaningful without inventing feats.' },
  { value: 'emotional_heartfelt', label: 'Emotional & Heartfelt', direction: 'Center the fictional bond through specific gestures, trust, thoughtful choices and emotionally resonant details. Show care rather than declaring the user’s private feelings or inventing real relationships.' },
  { value: 'dark_intense', label: 'Dark & Intense', direction: 'Use shadowed settings, layered mysteries, dramatic contrast and suspense with agency and a hopeful payoff. Keep danger non-graphic and age-appropriate. Do not introduce sexual content, forced romance, despair or punishment for resting.' },
  { value: 'whimsical_playful', label: 'Whimsical & Playful', direction: 'Use curious magical objects, surprising but coherent world rules, bright wonder and gentle situational humor. Keep events causally connected; never mock the user or make the companion speak.' },
  { value: 'romantic_fantasy', label: 'Romantic Fantasy', direction: 'Use enchanted settings, yearning, subtext, reciprocal care and gradually earned intimacy. Relationship direction is a separate explicit reader choice. Friendship receives the same depth, beautiful scenes and satisfying resolution. Never assume attraction from gender, appearance or activity.' },
] as const;
export type EpisodeStoryStyle = typeof EPISODE_STORY_STYLES[number]['value'];
export function isEpisodeStoryStyle(value: unknown): value is EpisodeStoryStyle {
  return EPISODE_STORY_STYLES.some(style => style.value === value);
}
export function resolveEpisodeStoryStyle(style: unknown, legacyTone?: unknown): EpisodeStoryStyle {
  if (isEpisodeStoryStyle(style)) return style;
  return legacyTone === 'gentle' ? 'soft_gentle' : legacyTone === 'playful' ? 'whimsical_playful' : 'epic_adventure';
}
export function episodeStyleDirection(style: unknown, legacyTone?: unknown): string {
  const selected = EPISODE_STORY_STYLES.find(item => item.value === resolveEpisodeStoryStyle(style, legacyTone))!;
  return `Selected story style: ${selected.label}. ${selected.direction} Apply this style to narration, pacing, fictional dialogue when appropriate, scene atmosphere, illustrations and future story beats. It takes precedence over the legacy tone. Preserve canonical identities, verified accomplishments and established continuity; changing style never resets the plot.`;
}

export const STORY_RELATIONSHIPS = [
  { value: 'friendship', label: 'Friendship & found family' },
  { value: 'romance', label: 'Open to romance for my adult traveler' },
] as const;
export type StoryRelationship = typeof STORY_RELATIONSHIPS[number]['value'];
export const resolveStoryRelationship = (value: unknown): StoryRelationship => value === 'romance' ? 'romance' : 'friendship';
export function relationshipDirection(value: unknown): string {
  const shared = 'The companion is always a family bond, never a romantic partner. Only clearly adult fictional people may participate in romance. Never infer the reader’s gender, orientation, real relationships or private feelings. No sexual content. Respect a declined invitation immediately. No affection, access to a partner, jealousy or separation tied to streaks, payments, completed tasks or absence. Preserve established relationships without repeating courtship or manufacturing breakups. Switching to friendship changes future framing respectfully without rewriting published events.';
  return (resolveStoryRelationship(value) === 'romance'
    ? 'Reader preference: open to romance, not automatic consent to any character. Offer a clearly labeled choice between growing closer romantically and keeping friendship before a romantic commitment. Every planned turn and resolution must also work as friendship if the reader declines romance or changes preferences. Never make a kiss or confession a required plot gate. The traveler chooses whom to approach; attraction must be reciprocal. Use remembered gestures, compatible values, humor, vulnerability and boundaries. Established couples can face an external problem together. When no approved adult traveler is present, keep the traveler out of romance and develop adult supporting relationships instead. '
    : 'Reader preference: friendship and found family. Do not court the traveler, imply romantic attraction or force a romantic choice. Build profound platonic intimacy, loyalty, vulnerability and a satisfying shared future. ') + shared;
}
const GENRE_ARCS: Record<EpisodeStoryStyle, string> = {
  soft_gentle: 'Dramatic engine: belonging, stewardship or repair. Six turns may be noticing a small need, accepting help, trying imperfectly, understanding the real need, sharing responsibility, and a lived-in improvement. Opposition may be incompatible routines, not a villain. Discoveries are emotional or practical, never mandatory conspiracies. A quiet scene must change a useful object, understanding or trust.',
  epic_adventure: 'Dramatic engine: an outward goal and a costly competing belief. Vary exploration, skillful cooperation, a setback caused by an established limitation, a changed strategy, a choice of methods and an earned victory. Give antagonists coherent methods, resources, boundaries and consequences that survive defeat. Bigger scale is not the only escalation; greater responsibility and a harder choice can matter more.',
  emotional_heartfelt: 'Dramatic engine: a relationship changing through action. Plan each person’s want and mistaken assumption, a specific caring gesture, disagreement with understandable stakes, an honest discovery, a changed behavior and a new shared practice. The payoff is an observed action or repaired promise, never a declaration about the reader’s feelings. Found family is a complete destination.',
  dark_intense: 'Dramatic engine: uncertainty, competing loyalties and the cost of control. Keep a private answer, fair observable clues, plausible alternate interpretations and a revelation that changes an available action. Threats obey rules and cannot be omniscient. Give relief and reliable allies between tension peaks. No cruelty to the companion, arbitrary betrayal or punishment for inactivity.',
  whimsical_playful: 'Dramatic engine: one wonderful rule with inconvenient consequences. Establish the rule clearly, explore it playfully, complicate it through a character’s desire, discover an overlooked implication and solve the problem using what was there all along. Humor comes from conflicting intentions and precise details. Avoid a parade of unrelated new magical objects.',
  romantic_fantasy: 'Dramatic engine: an external wish and a developing relationship, each with consequences for the other. Six turns may be a distinctive encounter, a freely chosen shared purpose, specific trust earned, honest vulnerability or a difference in values, a mutual choice, and a hopeful shared future. Emotional discoveries can replace mystery twists; never force a villain, betrayal, love triangle or breakup. Give both characters independent ambitions and obligations. Chemistry is specificity: a remembered preference, an inside joke, competent help, an offered hand that can be declined. Friendship follows equally meaningful turns. For existing partners, deepen an established bond while facing a new problem together.',
};
export function genreArcDirection(style: unknown, tone?: unknown): string {
  return GENRE_ARCS[resolveEpisodeStoryStyle(style,tone)] + ' Mix genres only when they support the central emotional promise. Preserve the reader’s chosen intensity. Reveal plans can be empty for stories without a mystery; insight must still be earned through earlier observed actions.';
}
