import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { ManualCampaignTask, ManualMilestone } from "../manualCampaign";

interface Props {
  milestones: ManualMilestone[];
  tasks: ManualCampaignTask[];
  start: string;
  end: string;
  onChange: (value: ManualMilestone[]) => void;
}

export function ManualMilestones({ milestones, tasks, start, end, onChange }: Props) {
  function update(id: string, patch: Partial<ManualMilestone>) {
    onChange(milestones.map(m => m.id === id ? { ...m, ...patch } : m));
  }
  function move(index: number, direction: number) {
    const ordered = [...milestones];
    ordered.splice(index + direction, 0, ...ordered.splice(index, 1));
    onChange(ordered);
  }
  return <section aria-label="Campaign milestones" className="space-y-3">
    {milestones.map((m, index) => <fieldset key={m.id} className="space-y-3 rounded-xl border border-white/15 p-3">
      <legend>Milestone {index + 1}</legend>
      <label className="block">Milestone name<Input maxLength={200} value={m.title} onChange={e => update(m.id, {title:e.target.value})}/></label>
      <label className="block">Done when<Input maxLength={2000} value={m.doneWhen} onChange={e => update(m.id, {doneWhen:e.target.value})}/></label>
      <label className="block">Milestone date (optional)<Input type="date" min={start} max={end || undefined} value={m.targetDate} onChange={e => update(m.id, {targetDate:e.target.value})}/></label>
      <fieldset><legend>{m.targetCount === null ? "Supporting tasks" : "Tasks that count"}</legend>
        {tasks.map((t, i) => <label key={t.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={m.taskIds.includes(t.id)}
          onChange={e => update(m.id, {helperIds:m.helperIds?.filter(id => id !== t.id),taskIds:e.target.checked ? [...m.taskIds,t.id] : m.taskIds.filter(id => id !== t.id)})}/>
          {t.title || `Task ${i+1}`}</label>)}
        {m.taskIds.some(id => !tasks.some(t => t.id === id)) && <Button variant="outline" onClick={() => update(m.id, {taskIds:m.taskIds.filter(id => tasks.some(t => t.id === id))})}>Remove missing task links</Button>}
      </fieldset>
      <fieldset><legend>Helps with preparation</legend>{tasks.filter(t=>!m.taskIds.includes(t.id)).map(t => <label key={t.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" aria-label={`Preparation: ${t.title}`} checked={m.helperIds?.includes(t.id) ?? false} onChange={e=>update(m.id,{helperIds:e.target.checked ? [...(m.helperIds ?? []),t.id] : m.helperIds?.filter(id=>id!==t.id)})}/>Preparation: {t.title}</label>)}
      {m.helperIds?.some(id=>!tasks.some(t=>t.id===id)) && <Button onClick={()=>update(m.id,{helperIds:m.helperIds?.filter(id=>tasks.some(t=>t.id===id))})}>Remove missing preparation links</Button>}</fieldset>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={m.targetCount !== null} onChange={e => update(m.id, {targetCount:e.target.checked ? 1 : null})}/>Count completed tasks automatically</label>
      {m.targetCount !== null && <label className="block">Completed tasks needed<Input type="number" min={1} max={100} value={m.targetCount || ""} onChange={e => update(m.id, {targetCount:Number(e.target.value)})}/></label>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" disabled={index === 0} onClick={() => move(index,-1)}>Move earlier</Button>
        <Button variant="outline" disabled={index === milestones.length-1} onClick={() => move(index,1)}>Move later</Button>
        <Button variant="ghost" onClick={() => onChange(milestones.filter(item => item.id !== m.id))}>Remove milestone</Button>
      </div>
    </fieldset>)}
    <Button variant="outline" disabled={milestones.length >= 100} onClick={() => onChange([...milestones,
      {id:crypto.randomUUID(), title:"", doneWhen:"", targetDate:"", taskIds:[], targetCount:null}])}>Add milestone</Button>
  </section>;
}

