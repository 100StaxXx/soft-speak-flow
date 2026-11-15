import { getCharacterClass, isCharacterClass, type CharacterClassId } from './characterClass.ts';
export interface EpisodeOutfit {
  version: 1;
  character_class: CharacterClassId;
  arc_id: string;
  season: 'winter' | 'spring' | 'summer' | 'fall';
  new_arc: boolean;
  tier: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  class_level: number;
}
export function isEpisodeOutfit(value: unknown): value is EpisodeOutfit {
  if (!value || typeof value !== 'object') return false;
  const outfit = value as EpisodeOutfit;
  return outfit.version === 1 && isCharacterClass(outfit.character_class)
    && typeof outfit.arc_id === 'string' && outfit.arc_id.length > 0
    && ['winter','spring','summer','fall'].includes(outfit.season)
    && typeof outfit.new_arc === 'boolean' && [0,1,2,3,4,5,6,7].includes(outfit.tier)
    && Number.isInteger(outfit.class_level) && outfit.class_level >= 1 && outfit.class_level <= 60;
}
const ARC_OUTFITS = {
  winter: 'A winter travel outfit: deep indigo and silver, a warm lined outer cloak, quilted layers and weatherproof boots.',
  spring: 'A spring journey outfit: forest green and soft gold, a light flowing mantle, fresh woven layers and leaf-pattern trim.',
  summer: 'A summer travel outfit: sand and turquoise, breathable layered fabric, a short shoulder cape and light practical boots.',
  fall: 'An autumn journey outfit: rust and dark copper, layered fabric, a weatherproof shoulder cloak and sturdy travel boots.',
};
const UPGRADES = [
  '',
  'Add carefully stitched cuffs and a distinctive polished clasp to the outfit.',
  'Keep the stitched cuffs and polished clasp; add detailed class-themed embroidery and finely crafted bracers.',
  'Keep those details and add layered class-themed shoulder pieces with a matching travel belt.',
  'Use finely tailored class layers, fitted bracers, an engraved clasp and a patterned shoulder mantle.',
  'Use an elaborate class ensemble with finely worked fastenings, richly embroidered fabric and a distinctive long mantle.',
  'Use an ornate class ensemble with intricate constellation patterns, a sculpted clasp and faint luminous trim.',
  'Use a fully realized class ensemble with detailed celestial fabric, a signature mantle and elegant luminous accents. Preserve the human body and face. No new powers or transformation.',
];
export function episodeOutfitDescription(outfit: EpisodeOutfit, originalClothing: string): string {
  const clothing = outfit.new_arc
    ? `${getCharacterClass(outfit.character_class)!.attire} ${ARC_OUTFITS[outfit.season]} Adapt materials and layers while keeping the class silhouette recognizable.`
    : originalClothing;
  return `${clothing} ${UPGRADES[outfit.tier]}`.trim();
}
/** Only this frozen Episode's explicit clothing change overrides the original portrait. */
export function outfitReferenceRule(hasOutfit: boolean): string {
  return hasOutfit
    ? 'AUTHORIZED OUTFIT UPDATE: the identity design sheet clothing is this Episode’s frozen outfit. It intentionally replaces the clothing in the original human portrait. Match that updated clothing consistently on every page. Keep the original human face, hair, illustrated skin tone and body proportions unchanged. Do not restore an earlier outfit from a reference or previous page. No other identity changes are authorized.'
    : 'The original approved human outfit and accessories remain unchanged.';
}
