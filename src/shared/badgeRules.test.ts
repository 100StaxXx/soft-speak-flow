import {describe,it,expect} from 'vitest';
import {BADGE_DEFINITIONS} from './badgeDefinitions';
import {evaluateBadges,visibleBadgeItems,type BadgeFilter} from './badgeRules';
import {validFacts,type BadgeContext,type BadgeFact} from './badgeEvidence';
const ctx=(facts:BadgeFact[]=[]):BadgeContext=>({facts,level:100,species:'dragon',companionAgeDays:1200});
const day=(n:number)=>new Date(Date.UTC(2022,0,1+n)).toISOString().slice(0,10);
const facts=(n:number,kind='quest',entity='one')=>Array.from({length:n},(_,i)=>({id:String(i),kind,day:day(i),entity}));
const get=(f:BadgeFact[],id:string)=>evaluateBadges(ctx(f),'2026-10-30')[`cosmiq_badge_${id}`];
describe('badge rules from persisted progress',()=>{
 it('has 120 stable unique badges and earns nothing from an empty account',()=>{
  expect(BADGE_DEFINITIONS).toHaveLength(120);expect(new Set(BADGE_DEFINITIONS.map(b=>b.id)).size).toBe(120);
  expect(Object.values(evaluateBadges(ctx(),'2026-10-30')).some(p=>p.earned)).toBe(false);
 });
 for(const b of BADGE_DEFINITIONS)it(`${b.name} has an attainable evidence path`,()=>{
  const f:BadgeFilter=b.filter;
  const evidence=Array.from({length:1200},(_,i)=>({id:String(i),kind:f.kind,day:day(i),entity:f.sameEntity?'one':String(i%30),category:f.category||f.categories?.[i%f.categories.length]||['mind','body','soul'][i%3],tag:f.tag||String(i%8),amount:100000,extra:{priority:true,onTime:true,minutes:10,subtasks:4,duration:800,milestones:20}}));
  expect(evaluateBadges(ctx(evidence),'2026-10-30')[b.id].earned).toBe(true);
 });
 it('requires distinct days and ignores duplicate IDs and future facts',()=>{
  const fifty=facts(50);expect(get(fifty,'01_01').earned).toBe(true);
  expect(get(fifty.map(f=>({...f,day:day(0)})),'01_01').earned).toBe(false);
  expect(get(Array(100).fill(fifty[0]),'01_01').earned).toBe(false);
  expect(validFacts([...fifty,{id:'bad',kind:'quest',day:'2026-02-30'},{id:'future',kind:'quest',day:'2027-01-01'}],'2026-10-30')).toHaveLength(50);
 });
 it('supports two, three, or four days per week without demanding daily streaks',()=>{
  for(const n of [2,3,4]){
   const scheduled=Array.from({length:12},(_,w)=>Array.from({length:n},(_,d)=>({id:`${w}-${d}`,kind:'ritual',entity:'habit',day:new Date(Date.UTC(2022,0,3+w*14+d)).toISOString().slice(0,10)}))).flat();
   expect(get(scheduled,`02_0${n}`).earned).toBe(true);
   expect(get(scheduled.slice(1),`02_0${n}`).earned).toBe(false);
   expect(get(scheduled.map((f,i)=>({...f,entity:String(i)})),`02_0${n}`).earned).toBe(false);
  }
 });
 it('uses highest cumulative pages per project, never the sum of repeated totals',()=>{
  const log=facts(30,'progress','book').map(f=>({...f,category:'learning',tag:'pages',amount:40}));
  expect(get(log,'04_03').earned).toBe(false);
  expect(get([...log,{...log[0],id:'final',amount:1000}],'04_03').earned).toBe(true);
 });
 it('requires a watched reveal, not the generated stage alone',()=>{
  expect(get([],'11_08').earned).toBe(false);
  expect(get([{id:'reveal',kind:'evolution',day:day(0),amount:7}],'11_08').earned).toBe(true);
 });
 it('does not reveal any locked secret or undiscovered activity names',()=>{
  const items=visibleBadgeItems(ctx(),'2026-10-30',new Map());
  expect(items.some(x=>x.category==='Secret Discoveries'||x.category==='Kitchen & Craft')).toBe(false);
  const earned=new Map([['cosmiq_badge_12_07','2026-10-30T12:00:00Z']]);
  expect(visibleBadgeItems(ctx(),'2026-10-30',earned).find(x=>x.id==='cosmiq_badge_12_07')?.earnedAt).toBeTruthy();
 });
 it('discovers only the activity that has evidence and preserves already earned history',()=>{
  const items=visibleBadgeItems(ctx([{id:'cook',kind:'session',category:'cooking',tag:'baking',day:day(0),entity:'cake'}]),'2026-10-30',new Map([['cosmiq_badge_01_01','2024-01-01']]));
  expect(items.some(x=>x.category==='Kitchen & Craft')).toBe(true);
  expect(items.some(x=>x.category==='Reading & Learning')).toBe(false);
  expect(items.find(x=>x.id==='cosmiq_badge_01_01')?.earnedAt).toBe('2024-01-01');
 });
});
