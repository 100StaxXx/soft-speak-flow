import { Button } from '@/components/ui/button';
import type { StoryOccasion } from '@/shared/episodeSpecialEvents';

export function EpisodeOccasions({occasions,onChange}:{occasions:StoryOccasion[];onChange:(value:StoryOccasion[])=>void}) {
 const update=(id:string,patch:Partial<StoryOccasion>)=>onChange(occasions.map(o=>o.id===id?{...o,...patch}:o));
 return <details className="rounded-2xl border border-amber-100/20 bg-indigo-950/20 p-4">
  <summary className="cursor-pointer font-serif text-lg text-amber-100">Special occasions <span className="font-sans text-xs text-muted-foreground">(optional{occasions.length?` · ${occasions.length}`:''})</span></summary>
  <p className="my-3 text-sm text-muted-foreground">Choose the holidays, birthdays, or personal dates you want woven into your nightly story. Nothing is selected automatically. Enter the next celebration date, not your birth year. Remove an occasion to stop using it in future stories.</p>
  <div className="space-y-4">{occasions.map((o,index)=><fieldset key={o.id} className="space-y-3 rounded-xl border border-white/10 bg-background/40 p-3">
   <legend className="px-1 text-sm">Occasion {index+1}</legend>
   <label className="block text-sm">Name<input aria-label={`Occasion ${index+1} name`} maxLength={80} value={o.label} onChange={e=>update(o.id,{label:e.target.value})} placeholder="A holiday or a date that matters to you" className="mt-1 min-h-11 w-full rounded-xl border bg-background p-3"/></label>
   <div className="grid gap-3 sm:grid-cols-2"><label className="block text-sm">Date<input aria-label={`Occasion ${index+1} date`} type="date" value={o.date} onChange={e=>update(o.id,{date:e.target.value})} className="mt-1 min-h-11 w-full rounded-xl border bg-background p-3"/></label>
   <label className="block text-sm">Occasion type<select aria-label={`Occasion ${index+1} type`} value={o.kind} onChange={e=>update(o.id,{kind:e.target.value as StoryOccasion['kind']})} className="mt-1 min-h-11 w-full rounded-xl border bg-background p-3"><option value="holiday">Holiday</option><option value="birthday">Birthday</option><option value="personal">Personal occasion</option></select></label></div>
   <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={o.annual} onChange={e=>update(o.id,{annual:e.target.checked})}/>Repeat on this date each year</label>
   <p className="text-xs text-muted-foreground">For holidays that move each year, leave repeat off and choose this year’s date.</p>
   <Button type="button" variant="ghost" onClick={()=>onChange(occasions.filter(item=>item.id!==o.id))} aria-label={`Remove occasion ${index+1}`}>Remove occasion</Button>
  </fieldset>)}</div>
  <Button type="button" variant="outline" className="mt-3" disabled={occasions.length>=12} onClick={()=>onChange([...occasions,{id:crypto.randomUUID(),label:'',date:'',annual:false,kind:'personal'}])}>Add special occasion</Button>
 </details>;
}
