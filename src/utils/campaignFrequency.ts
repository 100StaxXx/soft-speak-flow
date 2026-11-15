import { ritualCadence } from '../shared/ritualCadence';
/** Canonical cadence shared by persistence and the conflict-review preview. */
export const normalizeCampaignFrequency = (value:string): 'daily'|'5x_week'|'3x_week'|'monthly'|'custom' => {
 const {frequency}=ritualCadence(value);
 return frequency==='weekly'?'custom':frequency;
};
export function normalizeCampaignSchedule(value:string,days?:number[]|null,monthDays?:number[]|null) {
 const cadence=ritualCadence(value),frequency=normalizeCampaignFrequency(value);
 const monthly=frequency==='monthly'||(frequency==='custom'&&!!monthDays?.length);
 const selected=[...new Set(days||[])].filter(d=>Number.isInteger(d)&&d>=0&&d<=6).sort((a,b)=>a-b);
 return {frequency,custom_days:frequency==='daily'||monthly?null:frequency==='5x_week'?cadence.days:selected.length?selected:cadence.days.length?cadence.days:[0],
  custom_month_days:monthly?(monthDays?.length?[...monthDays]:[1]):null};
}
