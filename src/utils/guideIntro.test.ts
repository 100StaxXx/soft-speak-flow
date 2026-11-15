import {describe,it,expect} from 'vitest';
import {getGuideIntro} from './guideIntro';
import {firstDayDialogue,FIRST_DAY_LESSONS} from '@/features/storybook/firstDayLessons';
import {getFallbackResponse} from './mentorFallbacks';
describe('short guide copy',()=>{
 for(const slug of ['sage','lyra','icon','charles','princess','operator','rival','reign']){
  it(`${slug} has a short intro and brief tutorial stops`,()=>{
   const intro=getGuideIntro(slug);expect(intro.line.split(/\s+/).length).toBeLessThanOrEqual(55);
   expect([intro.line,...intro.helps].join(' ').split(/\s+/).length).toBeLessThanOrEqual(70);
   FIRST_DAY_LESSONS.forEach((_,step)=>expect(firstDayDialogue(step,slug,'The Guide').split(/\s+/).length).toBeLessThanOrEqual(45));
  });
 }
 it.each([['campaign','Journey'],['quest','Agenda'],['episode','preparation starts'],['hatch','Companion'],['check-in','Guide tab']])('provides useful offline %s guidance', (question,answer)=>{const result=getFallbackResponse(question,'Sage','calm');expect(result.isFallback).toBe(true);expect(result.content).toContain(answer);});
});
