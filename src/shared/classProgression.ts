export const PERSONAL_CLASS_LEVEL_CAP = 60;
// Same claimed form boundaries as the companion. XP remains owned by that system.
export const CLASS_COMPANION_FORM_BOUNDARIES = [0,1,5,13,21,36,56,81] as const;
export interface PersonalClassProgression {
  level: number;
  stage: number;
  companionLevel: number;
  nextLevelAtCompanionLevel: number | null;
}
export function personalClassLevel(companionLevel: number): number {
  const level = Number.isFinite(companionLevel) ? Math.max(0,Math.min(100,Math.floor(companionLevel))) : 0;
  return 1 + Math.floor(Math.max(0,level - 1) * 59 / 99);
}
export function personalClassProgression(earnedCompanionLevel: number, claimedCompanionLevel: number): PersonalClassProgression {
  const companionLevel = Number.isFinite(earnedCompanionLevel) ? Math.max(0,Math.min(100,Math.floor(earnedCompanionLevel))) : 0;
  const claimed = Number.isFinite(claimedCompanionLevel) ? Math.max(0,Math.min(companionLevel,Math.floor(claimedCompanionLevel))) : 0;
  const level = personalClassLevel(companionLevel);
  const stage = CLASS_COMPANION_FORM_BOUNDARIES.filter(boundary => boundary <= claimed).length - 1;
  let nextLevelAtCompanionLevel: number | null = null;
  for (let next = companionLevel + 1; next <= 100; next++) {
    if (personalClassLevel(next) > level) { nextLevelAtCompanionLevel = next; break; }
  }
  return { level, stage, companionLevel, nextLevelAtCompanionLevel };
}
