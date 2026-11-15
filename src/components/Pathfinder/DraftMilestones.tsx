import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { JourneyMilestone, JourneyRitual } from "@/hooks/useJourneySchedule";
import { checkMilestone, milestoneRule } from "@/features/campaign-plan/milestoneProgression";

interface Props {
  milestones: JourneyMilestone[];
  rituals: JourneyRitual[];
  start: string;
  end: string;
  onChange: (milestones: JourneyMilestone[]) => void;
}

export function DraftMilestones({ milestones, rituals, start, end, onChange }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  function update(m: JourneyMilestone, patch: Partial<JourneyMilestone>) {
    onChange(milestones.map(item => item.id === m.id ? { ...item, ...patch } : item));
  }
  return <section className="space-y-3 rounded-xl border border-border p-4" aria-label="Campaign milestones">
    <h3 className="font-semibold">Milestones ({milestones.length})</h3>
    {milestones.map(m => {
      const rule = milestoneRule(m);
      const error = checkMilestone(m, rituals, start, end);
      const setRule = (patch: Partial<typeof rule>) => update(m, { rule: { ...rule, ...patch } });
      return <div key={m.id} className="space-y-2 rounded-lg border border-border p-3">
        <button type="button" className="flex min-h-11 w-full items-center justify-between gap-3 text-left" aria-expanded={expanded === m.id}
          onClick={() => setExpanded(expanded === m.id ? null : m.id)}><strong>{m.title || "Untitled milestone"}</strong><span>Edit</span></button>
        <p className="text-sm text-muted-foreground">{m.targetDate}{rule.sessionTarget !== null ? ` · ${rule.sessionTarget} total ritual sessions` : " · Confirm the outcome yourself"}</p>
        {rule.ritualIds.length > 0 && <p className="text-sm text-muted-foreground">
          {rule.sessionTarget === null ? "Supporting rituals" : "Counts toward target"}: {rituals.filter(r => rule.ritualIds.includes(r.id)).map(r => r.title).join(", ") || "Review missing link"}
        </p>}
        {!!rule.helperIds?.length && <p className="text-sm">Preparation: {rituals.filter(r => rule.helperIds?.includes(r.id)).map(r => r.title).join(", ")}</p>}
        {expanded === m.id && <div className="space-y-3">
          <label className="block">Name<Input value={m.title} maxLength={200} onChange={e => update(m, { title: e.target.value, rule:{...rule,practiceInstruction:undefined} })}/></label>
          <label className="block">Done when<Input value={rule.doneWhen} onChange={e => setRule({ doneWhen: e.target.value, practiceInstruction:undefined })}/></label>
          <label className="block">Target date<Input type="date" min={start} max={end} value={m.targetDate} onChange={e => update(m, {targetDate:e.target.value})}/></label>
          <fieldset><legend>{rule.sessionTarget === null ? "Supporting rituals" : "Check-ins that count"}</legend>
            {rituals.map(r => <label key={r.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={rule.ritualIds.includes(r.id)}
              onChange={e => setRule({helperIds:rule.helperIds?.filter(id => id !== r.id),ritualIds:e.target.checked ? [...rule.ritualIds,r.id] : rule.ritualIds.filter(id=>id!==r.id)})}/>{r.title}</label>)}
            {rule.ritualIds.some(id=>!rituals.some(r=>r.id===id)) && <Button type="button" variant="outline" onClick={()=>setRule({ritualIds:rule.ritualIds.filter(id=>rituals.some(r=>r.id===id))})}>Remove missing links</Button>}
          </fieldset>
          <fieldset><legend>Helps with preparation</legend>
            {rituals.filter(r => !rule.ritualIds.includes(r.id)).map(r => <label key={r.id} className="flex min-h-11 items-center gap-2">
              <input type="checkbox" aria-label={`Preparation: ${r.title}`} checked={rule.helperIds?.includes(r.id) ?? false} onChange={e => setRule({helperIds:e.target.checked ? [...(rule.helperIds ?? []),r.id] : rule.helperIds?.filter(id => id !== r.id)})}/>Preparation: {r.title}</label>)}
            {rule.helperIds?.some(id => !rituals.some(r => r.id === id)) && <Button onClick={()=>setRule({helperIds:rule.helperIds?.filter(id=>rituals.some(r=>r.id===id))})}>Remove missing preparation links</Button>}
          </fieldset>
          {rule.sessionTarget === null && <label className="block">Try during practice<Input maxLength={600} value={rule.practiceInstruction ?? ""} onChange={e=>setRule({practiceInstruction:e.target.value})}/></label>}
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={rule.sessionTarget !== null}
            onChange={e => setRule({sessionTarget:e.target.checked ? 1 : null})}/>Complete after a set number of ritual check-ins</label>
          {rule.sessionTarget !== null && <label className="block">Total sessions since campaign start<Input type="number" min="1" step="1" value={rule.sessionTarget || ""} onChange={e=>setRule({sessionTarget:Number(e.target.value)})}/></label>}
          <div className="flex flex-wrap gap-2">
            {([-1, 1] as const).map(direction => {
              const index = milestones.findIndex(item => item.id === m.id);
              const destination = index + direction;
              return <Button key={direction} type="button" variant="outline" disabled={destination < 0 || destination >= milestones.length} onClick={() => {
                const ordered = [...milestones];
                ordered.splice(index, 1);
                ordered.splice(destination, 0, m);
                onChange(ordered);
              }}>{direction < 0 ? "Move earlier in list" : "Move later in list"}</Button>;
            })}
          </div>
          {milestones.length > 1 && <Button type="button" variant="ghost" onClick={()=>onChange(milestones.filter(item=>item.id!==m.id))}>Remove milestone</Button>}
        </div>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>;
    })}
    <Button type="button" variant="outline" disabled={milestones.length >= 100} onClick={()=>{
      const id=crypto.randomUUID();
      onChange([...milestones,{id,title:"",description:"",targetDate:end,phaseOrder:1,phaseName:"",isPostcardMilestone:false,milestonePercent:100,rule:{doneWhen:"",ritualIds:[],sessionTarget:null}}]);
      setExpanded(id);
    }}>Add milestone</Button>
  </section>;
}

