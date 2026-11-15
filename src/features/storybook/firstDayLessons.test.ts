import {describe,it,expect} from 'vitest';
import {FIRST_DAY_LESSONS,firstDayDialogue,firstDayConfirmation,resumeFirstDayLesson} from './firstDayLessons';
const mentors=['sage','lyra','icon','charles','princess','operator','rival','reign'];
describe('tutorial completion and checkpoints',()=>{
 it.each(mentors)('%s confirms each successful action without changing unrelated stops',slug=>{
  for(const step of [1,3,5]) {
   expect(firstDayConfirmation(step,slug)).toBeNull();
   const confirmation=firstDayConfirmation(step,slug,{checkInSaved:true,questSaved:true,campaignSaved:true});
   expect(confirmation?.body).toMatch(step===1?/check-in is saved/:step===3?/quest is in your Agenda/:/campaign is saved/);
   expect(confirmation?.body.split(/\s+/).length).toBeLessThanOrEqual(45);
   expect(confirmation?.body).not.toMatch(/[—–]| - /);
  }
  expect(firstDayConfirmation(6,slug,{checkInSaved:true,questSaved:true,campaignSaved:true})).toBeNull();
  expect(firstDayDialogue(7,slug)).toContain('You’re ready.');
 });
 it('keeps mentor confirmations distinct and falls back safely',()=>{
  for(const step of [1,3,5]) {
   const saved={checkInSaved:true,questSaved:true,campaignSaved:true};
   expect(new Set(mentors.map(slug=>firstDayConfirmation(step,slug,saved)?.body)).size).toBe(mentors.length);
   expect(firstDayConfirmation(step,'unknown',saved)).toEqual(firstDayConfirmation(step,'sage',saved));
  }
 });
 it('preserves existing checkpoints and resumes removed or former final stops at the finale',()=>{
  for(let lesson=0;lesson<=6;lesson++) expect(resumeFirstDayLesson({firstDayFlowVersion:2,lesson})).toBe(lesson);
  for(const lesson of [7,8]) expect(resumeFirstDayLesson({firstDayFlowVersion:2,lesson})).toBe(7);
  expect(FIRST_DAY_LESSONS[7].title).toBe('Your journey starts here');
  expect(FIRST_DAY_LESSONS.some(step=>step.route.includes('resist'))).toBe(false);
  expect(resumeFirstDayLesson({lesson:8})).toBe(0);
 });
});
