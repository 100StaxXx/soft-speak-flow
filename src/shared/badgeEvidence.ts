export interface BadgeFact {
 id: string; kind: string; day: string; entity?: string; category?: string; tag?: string;
 amount?: number; extra?: Record<string, unknown>;
}
export interface BadgeContext { facts: BadgeFact[]; level: number; species: string; companionAgeDays: number }
export interface BadgeProgress { value: number; target: number; ratio: number; earned: boolean }
const dayNumber=(day:string)=>Date.parse(`${day}T12:00:00Z`)/86400000;
export const weekKey=(day:string)=>{const d=new Date(`${day}T12:00:00Z`);d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));return d.toISOString().slice(0,10);};
export function validFacts(facts:BadgeFact[],today:string):BadgeFact[]{
 const ids=new Set<string>();return facts.filter(f=>{const parsed=Date.parse(`${f.day}T12:00:00Z`);if(ids.has(f.id)||!Number.isFinite(parsed)||new Date(parsed).toISOString().slice(0,10)!==f.day||f.day>today)return false;ids.add(f.id);return true;});
}
export const subset=(facts:BadgeFact[],kind:string,category?:string,tag?:string)=>facts.filter(f=>f.kind===kind&&(!category||f.category===category)&&(!tag||f.tag===tag));
export const distinct=(facts:BadgeFact[],key:(f:BadgeFact)=>string|undefined)=>new Set(facts.map(key).filter(Boolean)).size;
export const days=(facts:BadgeFact[])=>distinct(facts,f=>f.day);
export const weeks=(facts:BadgeFact[])=>distinct(facts,f=>weekKey(f.day));
export const months=(facts:BadgeFact[])=>distinct(facts,f=>f.day.slice(0,7));
export const span=(facts:BadgeFact[])=>facts.length?facts.reduce((n,f)=>Math.max(n,dayNumber(f.day)),-Infinity)-facts.reduce((n,f)=>Math.min(n,dayNumber(f.day)),Infinity):0;
export const number=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:0;
export const progress=(value:number,target:number):BadgeProgress=>({value:Math.min(value,target),target,ratio:Math.min(1,value/target),earned:value>=target});
export const all=(...conditions:BadgeProgress[]):BadgeProgress=>conditions.reduce((a,b)=>a.ratio<=b.ratio?a:b,progress(1,1));
export function groups(facts:BadgeFact[],key:(f:BadgeFact)=>string|undefined=f=>f.entity):BadgeFact[][]{const map=new Map<string,BadgeFact[]>();for(const f of facts){const k=key(f);if(k){const group=map.get(k);if(group)group.push(f);else map.set(k,[f]);}}return [...map.values()];}
export function sustained(facts:BadgeFact[],count:number,dayCount=0,spanDays=0):BadgeProgress{return all(progress(facts.length,count),dayCount?progress(days(facts),dayCount):progress(1,1),spanDays?progress(span(facts),spanDays):progress(1,1));}
export const qualifying=(sets:BadgeFact[][],test:(set:BadgeFact[])=>boolean)=>sets.filter(test).length;
