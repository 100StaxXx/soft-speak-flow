import type { CampaignPlan } from './model';
export interface RitualSuggestion { title: string; reason: string; days: number[]; minutes: number }
/** Only offer a starting point when there is no routine. A day off is not a gap. */
export function campaignRitualSuggestions(plan: CampaignPlan | null, title: string, _nextMilestone?: string | null, existing: string[] = []): RitualSuggestion[] {
 // Linked rituals include upcoming and paused routines. Do not replace them with generic extras.
 if (existing.length > 0) return [];
 const context = (plan?.outcome || title).trim().replace(/[.!?]+$/, "");
 const days = plan?.days.length ? plan.days : [0, 2, 4];
 const minutes = plan?.minutes || 15;
 return [plan?.kind === 'reading'
  ? {title: plan.subject ? `Read ${plan.subject}` : `Read for ${title}`, reason: `A regular reading session toward ${context}.`, days, minutes}
  : plan?.kind === 'training'
  ? {title: `Training for ${title}`, reason: `Make room for your chosen training routine toward ${context}. Adjust the activity and pace to suit you.`, days, minutes}
  : {title: `Work on ${title}`, reason: `One focused session toward ${context}.`, days, minutes}];
}
