import { practiceStep } from "./practice";
import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import type { Milestone } from "@/hooks/useMilestones";
import { supabase } from "@/integrations/supabase/client";
import { sortGoalMilestones } from "@/utils/goalMilestones";

interface Habit {
  id: string;
  title: string;
  description?: string | null;
  ritual_settings?: {paused?: boolean} | null;
}
interface Props { milestones: Milestone[]; habits: Habit[] }

export function CampaignRitualTransition({ milestones, habits }: Props) {
  const ordered = sortGoalMilestones(milestones);
  const index = ordered.findIndex(m => !m.completed_at);
  if (index < 1) return null;
  const previous = ordered[index-1];
  const next = ordered[index];
  if (next.ritual_transition || next.measure_kind === "ritual_completions") return null;
  const eligible = habits.filter(h => next.linked_habit_ids?.includes(h.id) && !h.ritual_settings?.paused);
  if (!eligible.length) return null;
  return <ReviewTransition key={previous.id + next.id} previous={previous} next={next} habits={eligible} />;
}

function ReviewTransition({ previous, next, habits }: {previous:Milestone; next:Milestone; habits:Habit[]}) {
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [habitId, setHabitId] = useState(habits[0].id);
  const habit = habits.find(h => h.id === habitId) ?? habits[0];
  const outcome = next.done_when?.trim() || next.title;
  const draftNotes = (h: Habit) => [h.description?.trim(), practiceStep(next.practice_instruction,outcome,h.title)].filter(Boolean).join("\n\n");
  const [notes, setNotes] = useState("");
  const [original, setOriginal] = useState("");
  const [error, setError] = useState("");
  const [resolved, setResolved] = useState(false);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  function preview(h: Habit) {
    setHabitId(h.id);
    setOriginal(h.description ?? "");
    setNotes(draftNotes(h));
    setEditing(true);
    setError("");
  }
  async function decide(keep: boolean) {
    if (locked.current) return;
    locked.current = true;
    setSaving(true);
    setError("");
    try {
      const response = await supabase.rpc("decide_campaign_ritual_transition", {
        p_previous: previous.id, p_next: next.id, p_habit: habit.id, p_keep: keep,
        p_notes: notes.trim(), p_original: original,
      });
      if (response.error) throw response.error;
      setResolved(true);
      void client.invalidateQueries({queryKey:["epics"]});
      void client.invalidateQueries({queryKey:["habits"]});
      void client.invalidateQueries({queryKey:["milestones",next.epic_id]});
    } catch (cause) {
      setError(cause && typeof cause === "object" && "message" in cause ? String(cause.message) : "Could not save your choice. Try again.");
      void client.invalidateQueries({queryKey:["epics"]});
      void client.invalidateQueries({queryKey:["milestones",next.epic_id]});
    } finally {
      locked.current = false;
      setSaving(false);
    }
  }
  if (resolved) return null;
  return <section className="campaign-panel space-y-3" aria-label="Next ritual focus">
    <h3 className="font-serif text-xl">Your next practice</h3>
    <p>You reached “{previous.title}”. Your next milestone is “{next.title}”.</p>
    {editing ? <>
      {habits.length > 1 && <label className="block">Ritual<select value={habit.id} disabled={saving}
        onChange={e => preview(habits.find(h => h.id === e.target.value)!)}>
        {habits.map(h => <option key={h.id} value={h.id}>{h.title}</option>)}
      </select></label>}
      <label className="block">Practice notes for {habit.title}
        <textarea className="mt-1 min-h-24 w-full rounded-xl border bg-background p-3" value={notes}
          disabled={saving} maxLength={4000} onChange={e => setNotes(e.target.value)} />
      </label>
      <Button disabled={saving || !notes.trim() || notes.trim() === original || habit.id !== habitId} onClick={() => void decide(false)}>Apply to this ritual</Button>
      <Button variant="ghost" disabled={saving} onClick={() => setEditing(false)}>Back</Button>
    </> : <>
      <p className="text-sm">{habit.title}: {practiceStep(next.practice_instruction,outcome,habit.title)}</p>
      <Button disabled={saving} onClick={() => preview(habit)}>Review ritual change</Button>
      <Button disabled={saving} variant="ghost" onClick={() => void decide(true)}>Keep my routine</Button>
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}

