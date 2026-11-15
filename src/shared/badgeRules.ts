import { BADGE_DEFINITIONS } from './badgeDefinitions.ts';
import { days, distinct, groups, months, number, progress, span, validFacts, weekKey, weeks, type BadgeContext, type BadgeFact, type BadgeProgress } from './badgeEvidence.ts';
export interface BadgeFilter { kind:string; category?:string; categories?:readonly string[]; tag?:string; sameEntity?:boolean; species?:string; flag?:string; maxMinutes?:number; minSubtasks?:number; minDuration?:number; minMilestones?:number }
export function matchingFacts(facts:BadgeFact[], filter:BadgeFilter):BadgeFact[]{
 return facts.filter(f=>f.kind===filter.kind&&(!filter.category||f.category===filter.category)&&(!filter.categories||filter.categories.includes(f.category||''))&&(!filter.tag||f.tag===filter.tag)&&(!filter.flag||f.extra?.[filter.flag]===true)&&(!filter.maxMinutes||(number(f.extra?.minutes)>0&&number(f.extra?.minutes)<=filter.maxMinutes))&&(!filter.minSubtasks||number(f.extra?.subtasks)>=filter.minSubtasks)&&(!filter.minDuration||number(f.extra?.duration)>=filter.minDuration)&&(!filter.minMilestones||number(f.extra?.milestones)>=filter.minMilestones));
}
function measure(f:BadgeFact[], metric:string, ctx:BadgeContext):number {
 if(metric==='count')return f.length;
 if(metric==='days')return days(f);
 if(metric==='weeks')return weeks(f);
 if(metric==='months')return months(f);
 if(metric==='span')return span(f);
 if(metric==='entities')return distinct(f,x=>x.entity);
 if(metric==='tags')return distinct(f,x=>x.tag);
 if(metric==='categories')return distinct(f,x=>x.category);
 if(metric==='age')return ctx.companionAgeDays;
 if(metric==='maxAmount')return f.reduce((n,x)=>Math.max(n,number(x.amount)),0);
 if(metric==='amount')return groups(f).reduce((n,g)=>n+g.reduce((m,x)=>Math.max(m,number(x.amount)),0),0);
 if(metric==='sameEntityCount')return groups(f).reduce((n,g)=>Math.max(n,g.length),0);
 if(metric==='weekendWeeks')return weeks(f.filter(x=>[0,6].includes(new Date(x.day+'T12:00:00Z').getUTCDay())));
 if(/^weeks[234]$/.test(metric))return groups(f,x=>weekKey(x.day)).filter(g=>days(g)>=Number(metric.slice(-1))).length;
 if(/^monthDays[48]$/.test(metric))return groups(f,x=>x.day.slice(0,7)).filter(g=>days(g)>=Number(metric.slice(-1))).length;
 throw new Error('Unknown badge measurement');
}
/** Only normalized, persisted evidence is accepted by the server. */
export function evaluateBadges(context:BadgeContext,today:string):Record<string,BadgeProgress>{
 const facts=validFacts(context.facts,today);
 return Object.fromEntries(BADGE_DEFINITIONS.map(b=>{
  const filter:BadgeFilter=b.filter;
  const matched=filter.species&&context.species.toLowerCase()!==filter.species?[]:matchingFacts(facts,filter);
  const sets=filter.sameEntity?groups(matched):[matched];
  const outcomes=sets.map(set=>b.conditions.map(c=>progress(measure(set,c.measure,context),c.target)).reduce((a,c)=>a.ratio<=c.ratio?a:c,progress(1,1)));
  return [b.id,outcomes.sort((a,c)=>c.ratio-a.ratio)[0]||progress(0,1)];
 }));
}
export function visibleBadgeItems(context:BadgeContext,today:string,awards:ReadonlyMap<string,string>){
 const result=evaluateBadges(context,today);
 return BADGE_DEFINITIONS.filter(b=>awards.has(b.id)||b.visibility==='Visible'||(b.visibility==='Discovery'&&matchingFacts(context.facts,b.filter).length>0)).map(b=>({id:b.id,name:b.name,category:b.category,requirement:b.requirement,difficulty:b.difficulty,earnedAt:awards.get(b.id)||null,progress:result[b.id].ratio}));
}
