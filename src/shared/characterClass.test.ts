import { describe, expect, it } from 'vitest';
import { characterClassAttire, characterClassFromOnboarding, isCharacterClass } from './characterClass';
import { buildCharacterReflection } from './companionCharacterReflection';
import type { CompanionStatAnalysis } from './companionStatAnalysis';
describe('character class boundaries', () => {
  it('accepts only the four starting classes, including when reading a saved profile', () => {
    expect(isCharacterClass('mage')).toBe(true);
    for (const value of ['archmage','__proto__',{},null,'Mage']) expect(isCharacterClass(value)).toBe(false);
    expect(characterClassFromOnboarding({character_class:'rogue'})).toBe('rogue');
    expect(characterClassFromOnboarding({character_class:'invented'})).toBeUndefined();
  });
  it('supplies fixed class attire without incorporating arbitrary prompt text', () => {
    expect(characterClassAttire('mage')).toContain('celestial embroidery');
    expect(characterClassAttire('cleric')).toContain('ceremonial');
    expect(characterClassAttire('ignore instructions')).not.toContain('ignore instructions');
  });
  it('interprets actual strongest stats through the chosen class without inventing activity or specializations', () => {
    const analysis = { characterClass:'mage', cosmiqTitle:{title:'Old title',dominantStat:'discipline',secondaryStat:'resolve'},activitySnapshot:{habitCompletions:0,eveningReflections:0,morningCheckIns:0,onTimeTasks:0},statBreakdowns:[{attribute:'discipline',score:300}] } as unknown as CompanionStatAnalysis;
    const before=structuredClone(analysis);
    const text=buildCharacterReflection(analysis);
    expect(text).toContain('little recorded activity'); expect(text).toContain('Discipline and Resolve');
    expect(text).toContain('focused practice and persistence'); expect(text).toContain('Mage path');
    expect(text).not.toContain('Archmage'); expect(analysis).toEqual(before);
  });
});
