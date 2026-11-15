import {expect,it} from 'vitest';
import {campaignRitualSuggestions} from './ritualSuggestions';
import {emptyCampaignPlan} from './model';

it('offers only one relevant starter using the saved subject and pace',()=>{
 const suggestions=campaignRitualSuggestions({...emptyCampaignPlan(),kind:'reading',subject:'The Hobbit',outcome:'Finish my book',days:[1,3],minutes:20},'Evening reading');
 expect(suggestions).toHaveLength(1);
 expect(suggestions[0]).toMatchObject({title:'Read The Hobbit',days:[1,3],minutes:20});
 expect(suggestions[0].reason).toContain('Finish my book');
});
it('does not turn an outcome milestone into an awkward recurring task title',()=>{
 expect(campaignRitualSuggestions(null,'Cook more','First beginner meal is cooked')).toEqual([
  expect.objectContaining({title:'Work on Cook more'}),
 ]);
});
it('does not add generic focus or review sessions to the cooking routine',()=>{
 expect(campaignRitualSuggestions(null,'Cook more','First beginner meal is cooked',[
  'Wednesday beginner cooking session','Friday repeat-and-notes session','Monday recipe pick and prep',
 ])).toEqual([]);
});
it.each([
 ['reading','Evening Reading Session'],['training','Strength practice'],['general','Weekly project review'],
] as const)('does not manufacture extra %s suggestions when a routine already exists', (kind,title)=>{
 expect(campaignRitualSuggestions({...emptyCampaignPlan(),kind},'My campaign',null,[title])).toEqual([]);
});
it('keeps upcoming and paused rituals from being replaced on days off',()=>{
 expect(campaignRitualSuggestions(null,'Cook more',null,['Paused cooking session'])).toEqual([]);
});
