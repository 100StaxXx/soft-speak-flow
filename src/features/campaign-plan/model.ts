export interface CampaignPlan {
  kind: 'reading' | 'training' | 'general';
  outcome: string;
  subject: string;
  baseline: number | null;
  current: number | null;
  target: number | null;
  unit: string;
  days: number[];
  minutes: number;
  preferred_time: string;
  constraints: string;
  questions_enabled: boolean;
}
export const emptyCampaignPlan = (): CampaignPlan => ({ kind:'general', outcome:'', subject:'', baseline:null, current:null, target:null, unit:'', days:[], minutes:20, preferred_time:'', constraints:'', questions_enabled:true });
export function validateCampaignPlan(plan: CampaignPlan) {
  if (!['reading','training','general'].includes(plan.kind) || !plan.outcome.trim() || plan.outcome.length>500) throw Error('Describe what success means in 500 characters or fewer.');
  if (plan.subject.length>200 || plan.constraints.length>1000 || plan.unit.length>40) throw Error('Please shorten the details.');
  if (!Number.isInteger(plan.minutes) || plan.minutes<5 || plan.minutes>240) throw Error('Choose a session length between 5 and 240 minutes.');
  if (plan.preferred_time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(plan.preferred_time)) throw Error('Choose a valid preferred time.');
  if (plan.days.some(d=>!Number.isInteger(d)||d<0||d>6) || new Set(plan.days).size!==plan.days.length) throw Error('Choose valid days.');
  for (const n of [plan.baseline,plan.current,plan.target]) if(n!==null&&(!Number.isFinite(n)||n<0||n>1e7)) throw Error('Enter a valid, non-negative measurement.');
  if ([plan.baseline,plan.current,plan.target].some(n=>n!==null) && !plan.unit.trim()) throw Error('Add a unit such as pages, sessions, or kg.');
  if(plan.target!==null && (plan.baseline===null||plan.current===null||plan.target===plan.baseline)) throw Error('A target needs a starting value and current value, and must differ from the start.');
  return plan;
}
export function measuredProgress(plan:CampaignPlan) {
  if(plan.target===null||plan.baseline===null||plan.current===null||plan.target===plan.baseline)return null;
  return Math.max(0,Math.min(100,100*(plan.current-plan.baseline)/(plan.target-plan.baseline)));
}
export interface CampaignFeedback {local_date:string;answer:string;skipped:boolean;measured_value:number|null}
export interface CampaignQuestionContext {date?:string;recentFeedback?:CampaignFeedback[];nextMilestone?:string|null}
export function campaignQuestion(plan:CampaignPlan,context:CampaignQuestionContext={}) {
 const day=context.date?Math.floor(Date.parse(`${context.date}T12:00:00Z`)/86400000):0;
 const variant=Number.isFinite(day)?((day%3)+3)%3:0;
 const previous=(context.recentFeedback||[]).filter(r=>!r.skipped&&r.local_date<(context.date||'')&&
  Date.parse(`${context.date}T12:00:00Z`)-Date.parse(`${r.local_date}T12:00:00Z`)<=3*86400000)
  .sort((a,b)=>b.local_date.localeCompare(a.local_date))[0];
 // Stored context precedes the answer; only the user's answer drives adaptation.
 const lastAnswer=previous?.answer.split('\n').at(-1)?.trim().toLowerCase()||'';
 if(/^(too much|taking it slowly|i need a smaller step|my plans changed|change my reading plan)$/.test(lastAnswer)) {
  return {prompt:'Last time you wanted a different pace. What would help your next step?',choices:['A shorter session','A different day','Keep the current plan'],hint:'Tell me what needs to fit. Nothing is rescheduled automatically.'};
 }
 if(measuredProgress(plan)===100)return {prompt:'Your recorded target is reached. What would you like to do next?',choices:['Reflect on what worked','Choose another target','Keep practicing'],hint:'Your campaign stays open until you choose to complete it.'};
 if(context.nextMilestone && variant===1)return {prompt:`What would help you move toward “${context.nextMilestone.slice(0,120)}”?`,choices:['I know my next step','Help me break it down','Something is in the way'],hint:'Share a useful next action or what is getting in the way…'};
 if(plan.kind==='reading') {
  const book=plan.subject.trim()?`“${plan.subject.trim().slice(0,100)}”`:'your reading';
  return [
   {prompt:`How is ${book} going?`,choices:['Enjoying it','Taking it slowly','Change my reading plan'],hint:'A page, a thought, or something you want to explore…'},
   {prompt:`What would you like to remember from ${book}?`,choices:['A useful idea','A question to explore','Nothing to add today'],hint:'Share your own notes; no need to repeat your book or page…'},
   {prompt:'What would make your next reading session easier?',choices:['A shorter session','A quieter time','The current plan fits'],hint:'Tell me what would help you keep reading…'},
  ][variant];
 }
 if(plan.kind==='training')return [
  {prompt:'How did your latest session feel?',choices:['Too easy','About right','Too much'],hint:'Tell me what worked or what needs adjusting…'},
  {prompt:'What would support your next session?',choices:['More recovery time','Adjust the activity','The current plan fits'],hint:'Share your energy, equipment, or scheduling needs…'},
  {prompt:'What felt useful in your recent training?',choices:['A steady routine','An activity I enjoyed','I want to try another approach'],hint:'An observation is enough; no new measurement is required…'},
 ][variant];
 return [
  {prompt:'How is this campaign fitting your day?',choices:['Good fit','I need a smaller step','My plans changed'],hint:'What would help your next step?'},
  {prompt:'What is the smallest useful next step?',choices:['Continue what I started','Break down a task','Make room in my schedule'],hint:'One manageable action is enough…'},
  {prompt:'What has helped you move forward recently?',choices:['A focused session','A clearer plan','Support from someone'],hint:'Share what worked or what you want to change…'},
 ][variant];
}
