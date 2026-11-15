import { describe,it,expect } from 'vitest';
import {previousReadPostcard,planEarnedChapter,orderEarnedChapters,verifiedStoryConsequences,validSceneChoices,readStoryMetadata,narrativeDirection,storyExcerpt} from './storyExperience';
const a={id:'a',title:'First run',milestone_percent:25,completed_at:'2026-10-18T12:00:00Z',sort_order:0,chapter_number:1};
const b={id:'b',title:'5K',milestone_percent:100,completed_at:null,sort_order:1,chapter_number:2};
describe('earned story continuity',()=>{
 it('does not mistake a completed 100 marker for the finished weighted plan',()=>{
  const plan=planEarnedChapter([{...a,completed_at:null},{...b,completed_at:a.completed_at}],100,[],false);
  expect(plan.isFinale).toBe(false);expect(plan.readingOrder).toBe(1);
 });
 it('ends at the actual last completed outcome, including an earlier marker',()=>{
  const plan=planEarnedChapter([{...a,completed_at:'2026-10-18T14:00:00Z'},{...b,completed_at:a.completed_at}],25,[{id:'old',chapter_number:2}],true);
  expect(plan.isFinale).toBe(true);expect(plan.readingOrder).toBe(3);
 });
 it('rejects locked and unknown milestones and never repeats a finale',()=>{
  expect(()=>planEarnedChapter([a,b],100,[],true)).toThrow(/Complete/);
  expect(()=>planEarnedChapter([a,b],55,[],true)).toThrow(/Complete/);
  expect(planEarnedChapter([a],25,[{id:'end',is_finale:true}],true).isFinale).toBe(false);
 });
 it('preserves earned order when a plan is edited and does not mutate cached chapters',()=>{
  const chapters=[{id:'new',chapter_number:1,story_metadata:{reading_order:3}},{id:'old',chapter_number:2}];
  expect(orderEarnedChapters(chapters).map(c=>c.id)).toEqual(['old','new']);expect(chapters[0].id).toBe('new');
 });
 it('supports a newly added milestone with no old blueprint',()=>{
  expect(planEarnedChapter([{...a,chapter_number:null}],25,[],true)).toMatchObject({readingOrder:1,blueprintChapter:null,isFinale:true});
 });
 it('only exposes consequences with a known memory and an exact passage',()=>{
  const prose='The traveler returned the silver compass at dawn.';
  const memories=[{id:'m',summary:'You chose to help the traveler.'}];
  expect(verifiedStoryConsequences([{memory_id:'m',evidence:prose,resolved:true},{memory_id:'fake',evidence:prose,resolved:true},{memory_id:'m',evidence:'This never happened in the chapter.',resolved:true}],prose,memories)).toEqual([{memory_id:'m',summary:memories[0].summary,evidence:prose,resolved:true}]);
 });
 it('rejects incomplete or duplicate scene options and strips task creation',()=>{
  const option={key:'help',label:'Help the traveler',detail:'Repair the small boat.',memorySummary:'You chose to repair the boat.',sideQuestTitle:'Create a task'};
  expect(validSceneChoices({question:'What next?',options:[option,option]})).toBeNull();
  const choices=validSceneChoices({question:'What next?',options:[option,{...option,key:'explore',label:'Explore the shore'}]});
  expect(choices?.options).toHaveLength(2);expect(choices?.options[0]).not.toHaveProperty('sideQuestTitle');
 });
 it('varies emotional rhythm and keeps old metadata readable',()=>{
  expect(new Set(Array.from({length:5},(_,i)=>narrativeDirection(i))).size).toBe(5);
  expect(narrativeDirection(2,true)).toContain('resolution');expect(readStoryMetadata(null)).toEqual({version:1});
  expect(storyExcerpt('One sentence. Another sentence about a quiet place.',24)).toBe('One sentence.');
 });
 it('recaps only earlier read chapters in the same adventure',()=>{
  const chapters=[{id:'1',epic_id:'e',companion_id:'c',chapter_number:1,story_content:'An earlier moment.'},{id:'2',epic_id:'e',companion_id:'c',chapter_number:2,story_content:'Current chapter.'},{id:'3',epic_id:'e',companion_id:'c',chapter_number:3,story_content:'Future reveal.'},{id:'other',epic_id:'another',companion_id:'c',chapter_number:1,story_content:'Unrelated reveal.'}];
  expect(previousReadPostcard(chapters[1],chapters,new Set(['3','other']))).toBeUndefined();
  expect(previousReadPostcard(chapters[1],chapters,new Set(['1','3','other']))).toBe('An earlier moment.');
 });

});
