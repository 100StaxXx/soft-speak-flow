/** Monday is zero. Suggested defaults are always reviewed before saving. */
export type RitualCadence = 'daily'|'5x_week'|'3x_week'|'weekly'|'monthly'|'custom';
const spread: Record<number,number[]> = {1:[0],2:[1,4],3:[0,2,4],4:[0,1,3,5],5:[0,1,2,3,4],6:[0,1,2,3,4,5],7:[0,1,2,3,4,5,6]};
const weekdays = ['mon','tue','wed','thu','fri','sat','sun'];
export function ritualCadence(value: unknown): {frequency:RitualCadence;days:number[]} {
 const raw=typeof value==='string'?value.toLowerCase().trim():'';
 const key=raw.replace(/[\s/-]+/g,'_');
 if(!key)return {frequency:'3x_week',days:[...spread[3]]};
 if(['daily','everyday','every_day','7x_week','7x'].includes(key))return {frequency:'daily',days:[]};
 if(['monthly','month','every_month'].includes(key))return {frequency:'monthly',days:[]};
 if(['weekdays','5x_week','5x','five_times','5_times'].includes(key))return {frequency:'5x_week',days:[...spread[5]]};
 if(['weekly','every_week','once','1x'].includes(key))return {frequency:'weekly',days:[0]};
 if(key==='weekends')return {frequency:'custom',days:[5,6]};
 if(key==='custom')return {frequency:'custom',days:[]};
 if(['biweekly','fortnightly','twice_daily'].includes(key))throw Error('Choose specific weekly or monthly ritual days; this repeat pattern is not supported yet.');
 const words:Record<string,string>={once:'1',twice:'2',thrice:'3',one:'1',two:'2',three:'3',four:'4',five:'5',six:'6',seven:'7'};
 const numeric=key.replace(/^(once|twice|thrice|one|two|three|four|five|six|seven)(?=_|$)/,word=>words[word]);
 const count=numeric.match(/^([1-7])(?:x|_times?|_days?)?(?:(?:_a|_per)?_week(?:ly)?)?$/);
 if(count){const n=Number(count[1]);return {frequency:n===7?'daily':n===5?'5x_week':n===3?'3x_week':n===1?'weekly':'custom',days:n===7?[]:[...spread[n]]};}
 const named=weekdays.flatMap((name,i)=>new RegExp('\\b'+name+'(?:day|sday|nesday|rsday|urday)?s?\\b','i').test(raw)?[i]:[]);
 if(named.length)return {frequency:'custom',days:named};
 throw Error('Choose daily, weekly, monthly, or specific ritual days.');
}
export function ritualWeekdayLabel(days:number[]):string {
 const names=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
 return [...new Set(days)].sort((a,b)=>a-b).map(day=>names[day]).join(', ');
}
