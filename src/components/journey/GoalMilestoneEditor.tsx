import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import type { Milestone } from "@/hooks/useMilestones";
import { validateMilestoneDetails, type MilestoneDetails } from "@/utils/goalMilestones";

interface Props {
  milestone?: Milestone | null;
  habits: Array<{ id: string; title: string }>;
  onSave: (details: MilestoneDetails) => Promise<void>;
  onCancel: () => void;
}
export function GoalMilestoneEditor({ milestone, habits, onSave, onCancel }: Props) {
  const [details, setDetails] = useState<MilestoneDetails>({
    title: milestone?.title ?? "", description: milestone?.description ?? null,
    target_date: milestone?.target_date?.slice(0, 10) ?? null, done_when: milestone?.done_when ?? null,
    target_value: milestone?.target_value ?? null, current_value: milestone?.current_value ?? 0,
    unit: milestone?.unit ?? null, linked_habit_ids: milestone?.linked_habit_ids ?? [],
    helper_habit_ids: milestone?.helper_habit_ids ?? [], practice_instruction: milestone?.practice_instruction ?? null,
    auto_complete: milestone?.auto_complete ?? false, measure_kind: milestone?.measure_kind ?? "manual",
    progress_weight: milestone?.progress_weight ?? 1,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const update = <K extends keyof MilestoneDetails>(key: K, value: MilestoneDetails[K]) => setDetails(old => ({ ...old, [key]: value }));
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) return;
    const validation = validateMilestoneDetails(details);
    if (validation) { setError(validation); return; }
    setBusy(true); setError("");
    try { await onSave(details); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Couldn't save. Your draft is still here; try again."); }
    finally { setBusy(false); }
  };
  return <form onSubmit={event => void submit(event)} className="space-y-4 p-4" aria-label={milestone ? "Edit milestone" : "Add milestone"}>
    <div><Label htmlFor="milestone-name">Milestone</Label><Input id="milestone-name" value={details.title} onChange={e => update("title", e.target.value)} placeholder="Run 2K without stopping" required maxLength={200} /></div>
    <div><Label htmlFor="milestone-done">Done when…</Label><Textarea id="milestone-done" value={details.done_when ?? ""} onChange={e => setDetails({...details,done_when:e.target.value || null,practice_instruction:null})} placeholder="Describe the result that shows you have reached this milestone." /></div>
    <div><Label htmlFor="milestone-description">Notes</Label><Textarea id="milestone-description" value={details.description ?? ""} onChange={e => update("description", e.target.value || null)} /></div>
    <div><Label htmlFor="milestone-date">Target date (optional)</Label><Input id="milestone-date" type="date" value={details.target_date ?? ""} onChange={e => update("target_date", e.target.value || null)} /></div>
    <fieldset className="space-y-2 rounded-xl border border-border p-3"><legend className="px-1 text-sm font-semibold">{details.measure_kind === "ritual_completions" ? "Check-ins that count" : "Supporting rituals"}</legend>
      {!habits.length && <p className="text-sm text-muted-foreground">Add a ritual to this goal to connect it here.</p>}
      {habits.map(h => <label key={h.id} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={details.linked_habit_ids.includes(h.id)} onChange={e => setDetails({...details, helper_habit_ids:details.helper_habit_ids?.filter(id=>id!==h.id), linked_habit_ids:e.target.checked ? [...details.linked_habit_ids,h.id] : details.linked_habit_ids.filter(id=>id!==h.id)})} />{h.title}</label>)}
    </fieldset>
    <fieldset><legend>Helps with preparation</legend>{habits.filter(h => !details.linked_habit_ids.includes(h.id)).map(h => <label key={h.id} className="flex min-h-11 items-center gap-2"><input type="checkbox" aria-label={`Preparation: ${h.title}`} checked={details.helper_habit_ids?.includes(h.id) ?? false} onChange={e => update("helper_habit_ids",e.target.checked ? [...(details.helper_habit_ids ?? []),h.id] : details.helper_habit_ids?.filter(id=>id!==h.id))}/>Preparation: {h.title}</label>)}</fieldset>
    {details.measure_kind === "manual" && <label>Try during practice<Input value={details.practice_instruction ?? ""} maxLength={600} onChange={e=>update("practice_instruction",e.target.value)}/></label>}
    <fieldset className="space-y-3 rounded-xl border border-border p-3"><legend className="px-1 text-sm font-semibold">Measure progress (optional)</legend>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={details.measure_kind === "ritual_completions"} onChange={e => update("measure_kind", e.target.checked ? "ritual_completions" : "manual")} />Count linked ritual completions since the goal started</label>
      <div className="grid grid-cols-2 gap-3"><div><Label htmlFor="milestone-current">Current</Label><Input id="milestone-current" type="number" min="0" step="any" value={details.current_value} disabled={details.measure_kind === "ritual_completions"} onChange={e => update("current_value", e.target.value === "" ? 0 : Number(e.target.value))} /></div>
      <div><Label htmlFor="milestone-target">Target</Label><Input id="milestone-target" type="number" min="0.01" step="any" value={details.target_value ?? ""} onChange={e => update("target_value", e.target.value === "" ? null : Number(e.target.value))} /></div></div>
      <div><Label htmlFor="milestone-unit">Unit</Label><Input id="milestone-unit" value={details.unit ?? ""} placeholder="sessions, pages, km…" onChange={e => update("unit", e.target.value || null)} /></div>
      <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="h-5 w-5 accent-primary" checked={details.auto_complete} onChange={e => update("auto_complete", e.target.checked)} />Complete automatically when this target is reached</label>
      <p className="text-xs text-muted-foreground">Otherwise, you decide when the outcome is achieved. Editing a completed milestone keeps its earned rewards.</p>
    </fieldset>
    <details><summary className="min-h-11 cursor-pointer py-3 text-sm">Progress weighting</summary><Label htmlFor="milestone-weight">Relative weight</Label><Input id="milestone-weight" type="number" min="1" max="100" value={details.progress_weight} onChange={e => update("progress_weight", Number(e.target.value))} /><p className="mt-2 text-xs text-muted-foreground">Default 1 gives each milestone equal weight. Existing plans change their progress calculation only after you review it.</p></details>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="sticky bottom-0 flex gap-2 border-t border-border bg-background py-3"><Button className="min-h-11 flex-1" disabled={busy} type="submit">{busy ? "Saving…" : "Save milestone"}</Button><Button className="min-h-11" variant="outline" type="button" onClick={onCancel} disabled={busy}>Cancel</Button></div>
  </form>;
}
