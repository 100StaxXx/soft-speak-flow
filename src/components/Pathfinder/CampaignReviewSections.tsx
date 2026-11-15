import { format, isValid, parseISO } from 'date-fns';
import { Flag } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { pathfinderSurface as theme } from '@/components/companion/usePlannerSurface';

type Milestone = { id: string; title: string; targetDate?: string | null; suggestedWeek?: number };
export function CampaignMilestoneSummary({ milestones }: { milestones: Milestone[] }) {
  return <section aria-label="Campaign milestones" className={cn(theme.raisedPanel, 'space-y-3 p-4')}>
    <h3 className="flex items-center gap-2 text-sm font-semibold text-stardust-gold"><Flag className="h-4 w-4 shrink-0 text-epic-nature"/>Milestones ({milestones.length})</h3>
    {milestones.map(m => {
      const date = m.targetDate ? parseISO(m.targetDate) : null;
      const label = date && isValid(date) ? format(date, 'MMM d') : m.suggestedWeek ? `Week ${m.suggestedWeek}` : 'Choose date';
      return <div key={m.id} className={cn(theme.mutedPanel, 'grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 p-3')}>
        <span className="min-w-0 break-words font-medium leading-relaxed">{m.title}</span>
        <Badge variant="outline" className={cn(theme.chip, 'min-w-[4.5rem] shrink-0 justify-center whitespace-nowrap tabular-nums')}>{label}</Badge>
      </div>;
    })}
  </section>;
}
export function CampaignReviewFields({title,why,privateCampaign,onTitleChange,onWhyChange}:{title:string;why:string;privateCampaign:boolean;onTitleChange:(value:string)=>void;onWhyChange:(value:string)=>void}) {
  return <>
    <div className={cn(theme.raisedPanel, 'space-y-3 p-4')}>
      {privateCampaign && <p className="text-xs leading-relaxed text-muted-foreground">This campaign starts private. You can invite others later.</p>}
      <Label htmlFor="epic-title" className="block text-sm font-medium text-foreground">Campaign Name</Label>
      <Input id="epic-title" value={title} onChange={e=>onTitleChange(e.target.value)} placeholder="Name your campaign" className={theme.textField}/>
    </div>
    <div className={cn(theme.raisedPanel, 'space-y-3 p-4')}>
      <Label htmlFor="epic-why" className="block text-sm font-medium text-foreground">Your Why</Label>
      <Textarea id="epic-why" value={why} onChange={e=>onWhyChange(e.target.value)} required aria-required="true" aria-describedby="epic-why-help" placeholder="I want to build confidence and keep a promise to myself, even on the days it feels hard." rows={4} className={cn(theme.textField,'min-h-[120px] resize-y leading-relaxed focus:placeholder:text-transparent')}/>
      <p id="epic-why-help" className="text-xs leading-relaxed text-muted-foreground">Required. In your own words, what makes this campaign matter to you?</p>
    </div>
  </>;
}
