BEGIN;

-- NULL means the check-in predates attribution. An empty list means no minute target was credited.
ALTER TABLE public.quest_session_checkins ADD COLUMN minute_credits jsonb
  CHECK (jsonb_typeof(minute_credits)='array');

CREATE OR REPLACE FUNCTION public.answer_quest_checkin(p_task uuid,p_day date,p_time time,p_duration integer,p_token uuid,p_answer text,p_minutes integer)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE t public.daily_tasks; r public.quest_session_checkins; reward json; minutes_done integer; grants jsonb := '[]'::jsonb;
BEGIN
  IF p_answer IS NULL OR p_answer NOT IN ('done','partial','skipped','moved','dismissed') THEN RAISE EXCEPTION 'Unknown answer'; END IF;
  -- Use the same lock order as the quest completion and XP writer.
  PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text),hashtext('task_xp:'||p_task::text));
  SELECT * INTO STRICT t FROM public.daily_tasks WHERE user_id=auth.uid() AND id=p_task FOR UPDATE;
  SELECT * INTO STRICT r FROM public.quest_session_checkins WHERE user_id=auth.uid() AND task_id=t.id AND session_day=p_day AND token=p_token FOR UPDATE;
  IF r.answered IS NOT NULL THEN
    IF r.answered=p_answer AND (p_answer<>'partial' OR r.minutes=p_minutes) THEN RETURN; END IF;
    RAISE EXCEPTION 'Already answered';
  END IF;
  IF t.completed OR t.task_date IS DISTINCT FROM p_day OR t.scheduled_time IS DISTINCT FROM p_time
     OR t.estimated_duration IS DISTINCT FROM p_duration OR t.excluded_from_planner_at IS NOT NULL
     OR EXISTS (SELECT FROM public.habit_completions c WHERE c.user_id=t.user_id AND c.habit_id=t.habit_source_id AND c.date=p_day AND c.completed_at IS NOT NULL)
     THEN RAISE EXCEPTION 'Session changed'; END IF;
  IF p_answer='partial' AND (p_minutes IS NULL OR p_minutes<1 OR (p_duration IS NOT NULL AND p_minutes>=p_duration) OR p_minutes>1440)
     THEN RAISE EXCEPTION 'Check the minutes'; END IF;
  minutes_done:=CASE WHEN p_answer='done' THEN p_duration WHEN p_answer='partial' THEN p_minutes END;
  IF p_answer='done' THEN
    reward:=public.complete_quest_with_xp(t.id,t.user_id,t.xp_reward);
    IF (reward->>'success')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION 'Completion failed'; END IF;
  END IF;
  UPDATE public.quest_session_checkins SET answered=p_answer,minutes=minutes_done WHERE user_id=t.user_id AND task_id=t.id AND session_day=p_day;
  UPDATE public.daily_tasks SET session_outcome=p_answer,actual_time_spent=coalesce(minutes_done,actual_time_spent) WHERE id=t.id;
  IF minutes_done IS NOT NULL THEN
    WITH credited AS (
    UPDATE public.epic_milestones m SET current_value=coalesce(current_value,0)+minutes_done,updated_at=now()
    WHERE m.user_id=t.user_id AND m.completed_at IS NULL AND m.measure_kind='manual' AND m.target_value IS NOT NULL
      AND lower(trim(m.unit)) IN ('min','mins','minute','minutes')
      AND (t.id=ANY(m.linked_task_ids) OR t.habit_source_id=ANY(m.linked_habit_ids))
      AND EXISTS (SELECT FROM public.epics e WHERE e.id=m.epic_id AND e.status='active' AND p_day>=e.start_date::date)
    RETURNING m.id, m.title, minutes_done AS minutes
    )
    SELECT coalesce(jsonb_agg(to_jsonb(credited) ORDER BY id),'[]'::jsonb)
      INTO grants FROM credited;
  END IF;
  UPDATE public.quest_session_checkins SET minute_credits=grants
    WHERE user_id=t.user_id AND task_id=t.id AND session_day=p_day;
END;
$$;

-- PostgREST computed field. Credit reads never update a milestone or the quest.
CREATE FUNCTION public.agenda_milestone_credit(task public.daily_tasks)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT CASE WHEN task.user_id IS DISTINCT FROM auth.uid()
   OR (task.completed IS NOT TRUE AND task.session_outcome IS NULL) THEN NULL ELSE (
   WITH checkin AS (
     SELECT c.minute_credits,c.minutes FROM public.quest_session_checkins c
     WHERE c.user_id=auth.uid() AND c.task_id=task.id AND c.session_day=task.task_date
   ), credited AS (
     SELECT g.* FROM checkin CROSS JOIN LATERAL jsonb_to_recordset(checkin.minute_credits)
       AS g(id uuid, title text, minutes integer)
   ), related AS (
     SELECT m.*, CASE
       WHEN m.measure_kind='task_completions' AND m.epic_id=task.epic_id AND task.id=ANY(m.linked_task_ids) THEN 'quest'
       WHEN m.measure_kind='ritual_completions' AND task.habit_source_id=ANY(m.linked_habit_ids) THEN 'ritual'
       WHEN m.measure_kind='manual' AND m.target_value IS NOT NULL AND lower(trim(m.unit)) IN ('min','mins','minute','minutes')
         AND (task.id=ANY(m.linked_task_ids) OR task.habit_source_id=ANY(m.linked_habit_ids)) THEN 'minutes'
       WHEN task.id=ANY(m.helper_task_ids) OR task.habit_source_id=ANY(m.helper_habit_ids) THEN 'helper'
       ELSE 'practice' END AS basis, e.start_date
     FROM public.epic_milestones m JOIN public.epics e ON e.id=m.epic_id
     WHERE m.user_id=auth.uid() AND (task.id=ANY(m.linked_task_ids) OR task.id=ANY(m.helper_task_ids)
       OR task.habit_source_id=ANY(m.linked_habit_ids) OR task.habit_source_id=ANY(m.helper_habit_ids))
   ), lines AS (
     SELECT r.id,r.title,r.basis,r.current_value,r.target_value,CASE r.basis
       WHEN 'quest' THEN (task.completed IS TRUE)::integer
       WHEN 'ritual' THEN (EXISTS (SELECT FROM public.habit_completions h WHERE h.user_id=auth.uid()
         AND h.habit_id=task.habit_source_id AND h.date=task.task_date AND h.date>=r.start_date::date AND h.completed_at IS NOT NULL))::integer
       WHEN 'minutes' THEN CASE WHEN EXISTS(SELECT FROM checkin WHERE minute_credits IS NULL AND minutes>0) THEN NULL ELSE 0 END
       ELSE 0 END AS amount
     FROM related r WHERE NOT EXISTS(SELECT FROM credited g WHERE g.id=r.id)
     UNION ALL
     SELECT g.id,coalesce(m.title,g.title),'minutes',m.current_value,m.target_value,g.minutes
     FROM credited g LEFT JOIN public.epic_milestones m ON m.id=g.id AND m.user_id=auth.uid()
   )
   SELECT coalesce(jsonb_agg(to_jsonb(lines) ORDER BY basis,title,id),'[]'::jsonb) FROM lines
 ) END;
$$;
REVOKE ALL ON FUNCTION public.agenda_milestone_credit(public.daily_tasks) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.agenda_milestone_credit(public.daily_tasks) TO authenticated,service_role;
NOTIFY pgrst,'reload schema';
COMMIT;
