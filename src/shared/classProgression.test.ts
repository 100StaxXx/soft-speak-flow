import { expect, it } from 'vitest';
import { CLASS_COMPANION_FORM_BOUNDARIES, personalClassLevel, personalClassProgression } from './classProgression';
import { getProgressionThreshold, getVisualStage, PROGRESSION_STORY_CHECKPOINT_LEVELS, resolveProgressionLevelFromXp } from '@/config/progression';
it('finishes class level 60 with companion level 100 and never gives levels for reading Episodes',()=>{
 expect(personalClassLevel(0)).toBe(1);expect(personalClassLevel(100)).toBe(60);expect(personalClassLevel(99)).toBe(59);
 for(let n=1;n<=100;n++)expect(personalClassLevel(n)).toBeGreaterThanOrEqual(personalClassLevel(n-1));
});
it('uses every companion visual boundary and does not evolve an outfit ahead of a claim',()=>{
 expect(CLASS_COMPANION_FORM_BOUNDARIES).toEqual(PROGRESSION_STORY_CHECKPOINT_LEVELS);
 for(const n of CLASS_COMPANION_FORM_BOUNDARIES)expect(personalClassProgression(n,n).stage).toBe(getVisualStage(n));
 expect(personalClassProgression(13,5)).toMatchObject({level:8,stage:2});
});
it('keeps relative class pacing for legacy, paced and long-growth XP policies',()=>{
 for(const progression_policy_version of [null,'cosmiq_paced_growth_v2','cosmiq_long_growth_v3']){
  const context={progression_policy_version};
  for(const n of [1,5,13,21,36,56,81,100]){
   const xp=getProgressionThreshold(n,context)!;
   const earned=resolveProgressionLevelFromXp(xp,context);
   expect(personalClassProgression(earned,n)).toEqual(personalClassProgression(n,n));
  }
 }
});
it('bounds invalid inputs and holds the final level',()=>{
 for(const n of [NaN,Infinity,-10])expect(personalClassProgression(n,n)).toMatchObject({level:1,stage:0});
 expect(personalClassProgression(500,500)).toMatchObject({level:60,stage:7,nextLevelAtCompanionLevel:null});
});
