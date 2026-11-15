export const CHARACTER_CLASSES = [
  { id: 'warrior', name: 'Warrior', traits: 'Strength · Discipline · Resilience',
    description: 'Meet challenges head-on and keep moving forward.',
    specializations: ['Berserker', 'Warden', 'Duelist'],
    attire: 'Practical fantasy armor, bracers, sturdy boots, and a short cloak.',
    color: '#efb277', gradient: 'from-amber-500/20 via-orange-950/30 to-slate-950',
    statMeaning: { vitality: 'endurance', wisdom: 'battlefield insight', discipline: 'steady training', resolve: 'courage', creativity: 'resourcefulness', alignment: 'a personal code' } },
  { id: 'mage', name: 'Mage', traits: 'Intelligence · Creativity · Mastery',
    description: 'Follow your curiosity and turn ideas into something new.',
    specializations: ['Elementalist', 'Arcanist', 'Summoner'],
    attire: 'Layered fantasy robes with celestial embroidery and a simple spellbook.',
    color: '#c3adff', gradient: 'from-violet-500/25 via-violet-950/30 to-slate-950',
    statMeaning: { vitality: 'stamina for exploration', wisdom: 'arcane insight', discipline: 'focused practice', resolve: 'persistence', creativity: 'imagination', alignment: 'purposeful discovery' } },
  { id: 'rogue', name: 'Rogue', traits: 'Agility · Strategy · Independence',
    description: 'Find your own way with clever thinking and a little daring.',
    specializations: ['Assassin', 'Ranger', 'Trickster'],
    attire: 'Light fantasy leather layers, a hooded cloak worn with the face fully visible, a utility belt, and boots.',
    color: '#83d9d0', gradient: 'from-teal-500/20 via-teal-950/30 to-slate-950',
    statMeaning: { vitality: 'readiness for adventure', wisdom: 'sharp observation', discipline: 'careful preparation', resolve: 'boldness', creativity: 'inventive solutions', alignment: 'an inner compass' } },
  { id: 'cleric', name: 'Cleric', traits: 'Balance · Compassion · Purpose',
    description: 'Grow with intention and make space for what matters.',
    specializations: ['Priest', 'Druid', 'Monk'],
    attire: 'Light ceremonial fantasy armor, flowing cloth, and an original softly luminous emblem without real-world religious symbols.',
    color: '#f4dfa3', gradient: 'from-yellow-200/20 via-amber-950/20 to-slate-950',
    statMeaning: { vitality: 'renewal', wisdom: 'reflection', discipline: 'daily devotion', resolve: 'quiet strength', creativity: 'fresh perspective', alignment: 'purpose' } },
] as const;
export type CharacterClassId = typeof CHARACTER_CLASSES[number]['id'];
export function isCharacterClass(value: unknown): value is CharacterClassId {
  return typeof value === 'string' && CHARACTER_CLASSES.some(item => item.id === value);
}
export function getCharacterClass(value: unknown) {
  return CHARACTER_CLASSES.find(item => item.id === value);
}
export function characterClassFromOnboarding(value: unknown): CharacterClassId | undefined {
  const id = value && typeof value === 'object' ? (value as Record<string, unknown>).character_class : undefined;
  return isCharacterClass(id) ? id : undefined;
}
export function characterClassAttire(value: unknown): string {
  const selected = getCharacterClass(value);
  return selected
    ? `Chosen story class: ${selected.name}. Dress the character in this class attire: ${selected.attire} Keep clothing age-appropriate, nonsexual, and consistent across future Episodes. Preserve the person's face and hair. Appearance preferences cannot override this outfit. This is a starting class, not a specialization or expert rank.`
    : 'Choose a simple, age-appropriate fantasy adventurer outfit that can remain consistent in future stories.';
}
