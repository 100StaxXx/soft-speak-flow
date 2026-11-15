BEGIN;

-- An unanswered check-in is an observation about the schedule, never a skip.
ALTER TABLE public.daily_tasks ADD COLUMN session_outcome text
  CHECK (session_outcome IN ('done','partial','skipped','moved','dismissed'));

CREATE TABLE public.quest_session_checkins (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL REFERENCES public.daily_tasks(id) ON DELETE CASCADE,
  session_day date NOT NULL,
  asked_day date NOT NULL,
  token uuid NOT NULL,
  answered text CHECK (answered IN ('done','partial','skipped','moved','dismissed')),
  minutes integer CHECK (minutes > 0),
  PRIMARY KEY (user_id, task_id, session_day),
  UNIQUE (user_id, asked_day)
);
ALTER TABLE public.quest_session_checkins ENABLE ROW LEVEL SECURITY;
CREATE POLICY own_session_checkins ON public.quest_session_checkins FOR ALL TO authenticated
  USING (user_id=auth.uid()) WITH CHECK (user_id=auth.uid() AND EXISTS
    (SELECT FROM public.daily_tasks t WHERE t.id=task_id AND t.user_id=auth.uid()));
GRANT SELECT,INSERT,UPDATE ON public.quest_session_checkins TO authenticated;

CREATE FUNCTION public.quest_checkin_candidates(p_zone text)
RETURNS SETOF public.daily_tasks LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT t.* FROM public.daily_tasks t
  WHERE t.user_id=auth.uid() AND t.task_date BETWEEN (now() AT TIME ZONE p_zone)::date-2 AND (now() AT TIME ZONE p_zone)::date
    AND CASE WHEN t.scheduled_time IS NOT NULL AND t.schedule_timezone IS NOT NULL THEN
      (((t.task_date+t.scheduled_time) AT TIME ZONE t.schedule_timezone) AT TIME ZONE p_zone)::date
      ELSE t.task_date END=(now() AT TIME ZONE p_zone)::date-1
    AND (t.scheduled_time IS NULL OR
      ((t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone))
        + make_interval(mins=>coalesce(t.estimated_duration,30)) <= now())
    AND t.completed IS NOT TRUE AND t.excluded_from_planner_at IS NULL AND t.session_outcome IS NULL
    AND NOT EXISTS (SELECT FROM public.habit_completions c WHERE c.user_id=t.user_id
      AND c.habit_id=t.habit_source_id AND c.date=t.task_date AND c.completed_at IS NOT NULL)
    AND NOT EXISTS (SELECT FROM public.habits h WHERE h.id=t.habit_source_id AND h.user_id=t.user_id
      AND h.ritual_settings->'exceptions'->t.task_date::text->>'kind' IN ('skip','move'))
    AND EXISTS (SELECT FROM public.epic_milestones m JOIN public.epics e ON e.id=m.epic_id
      WHERE m.user_id=t.user_id AND e.status='active' AND m.completed_at IS NULL
      AND NOT EXISTS (SELECT FROM public.cosmiq_campaign_plans plan WHERE plan.epic_id=e.id AND plan.user_id=t.user_id
        AND plan.plan->>'questions_enabled'='false')
      AND t.task_date >= e.start_date::date
      AND (t.id=ANY(m.linked_task_ids) OR t.habit_source_id=ANY(m.linked_habit_ids)))
  ORDER BY t.scheduled_time NULLS LAST,t.id
$$;

CREATE FUNCTION public.claim_quest_checkin(p_task uuid,p_day date,p_time time,p_duration integer,p_zone text,p_token uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE today date := (now() AT TIME ZONE p_zone)::date;
BEGIN
  PERFORM 1 FROM public.daily_tasks WHERE user_id=auth.uid() AND id=p_task FOR UPDATE;
  IF NOT EXISTS (SELECT FROM public.quest_checkin_candidates(p_zone) t WHERE t.id=p_task AND t.task_date=p_day
    AND t.scheduled_time IS NOT DISTINCT FROM p_time AND t.estimated_duration IS NOT DISTINCT FROM p_duration) THEN RETURN false; END IF;
  INSERT INTO public.quest_session_checkins(user_id,task_id,session_day,asked_day,token)
    VALUES(auth.uid(),p_task,p_day,today,p_token) ON CONFLICT DO NOTHING;
  RETURN EXISTS (SELECT FROM public.quest_session_checkins WHERE user_id=auth.uid()
    AND task_id=p_task AND session_day=p_day AND token=p_token AND answered IS NULL);
END;
$$;

CREATE FUNCTION public.answer_quest_checkin(p_task uuid,p_day date,p_time time,p_duration integer,p_token uuid,p_answer text,p_minutes integer)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE t public.daily_tasks; r public.quest_session_checkins; reward json; minutes_done integer;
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
    UPDATE public.epic_milestones m SET current_value=coalesce(current_value,0)+minutes_done,updated_at=now()
    WHERE m.user_id=t.user_id AND m.completed_at IS NULL AND m.measure_kind='manual' AND m.target_value IS NOT NULL
      AND lower(trim(m.unit)) IN ('min','mins','minute','minutes')
      AND (t.id=ANY(m.linked_task_ids) OR t.habit_source_id=ANY(m.linked_habit_ids))
      AND EXISTS (SELECT FROM public.epics e WHERE e.id=m.epic_id AND e.status='active' AND p_day>=e.start_date::date);
  END IF;
END;
$$;

CREATE FUNCTION public.reset_quest_session_outcome() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF NEW.task_date IS DISTINCT FROM OLD.task_date THEN NEW.session_outcome:=NULL;
  ELSIF NEW.completed IS DISTINCT FROM OLD.completed THEN
    NEW.session_outcome:=CASE WHEN NEW.completed THEN 'done' END;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER reset_quest_session_outcome BEFORE UPDATE OF task_date,completed ON public.daily_tasks
  FOR EACH ROW EXECUTE FUNCTION public.reset_quest_session_outcome();
REVOKE ALL ON FUNCTION public.quest_checkin_candidates(text),public.claim_quest_checkin(uuid,date,time,integer,text,uuid),
 public.answer_quest_checkin(uuid,date,time,integer,uuid,text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.quest_checkin_candidates(text),public.claim_quest_checkin(uuid,date,time,integer,text,uuid),
 public.answer_quest_checkin(uuid,date,time,integer,uuid,text,integer) TO authenticated;
CREATE OR REPLACE FUNCTION public.campaign_milestone_activity(p_epic uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
WITH mine AS (
 SELECT e.id,e.start_date FROM public.epics e WHERE e.id=p_epic
 AND EXISTS(SELECT FROM public.epic_milestones m WHERE m.user_id=auth.uid() AND m.epic_id=e.id)
), links AS (
 SELECT unnest(m.linked_habit_ids) AS id FROM public.epic_milestones m JOIN mine ON mine.id=m.epic_id WHERE m.user_id=auth.uid()
), entries AS (
 SELECT DISTINCT ON (c.habit_id,c.date) c.habit_id AS id,c.date AS day,'ritual' AS kind,true AS done,c.completed_at AS marked,h.title,NULL::integer AS minutes,NULL::time AS time,NULL::text AS outcome,NULL::integer AS recorded_minutes
 FROM public.habit_completions c JOIN public.habits h ON h.id=c.habit_id CROSS JOIN mine
 WHERE c.user_id=auth.uid() AND c.habit_id IN (SELECT id FROM links) AND c.completed_at IS NOT NULL AND c.date>=mine.start_date::date
 ORDER BY c.habit_id,c.date,c.completed_at
), agenda AS (
 SELECT coalesce(t.habit_source_id,t.id) AS id,t.task_date AS day,
 CASE WHEN t.habit_source_id IS NULL THEN 'task' ELSE 'booking' END AS kind,t.completed AS done,t.completed_at AS marked,t.task_text AS title,t.estimated_duration AS minutes,t.scheduled_time AS time,t.session_outcome AS outcome,t.actual_time_spent AS recorded_minutes
 FROM public.daily_tasks t JOIN mine ON mine.id=t.epic_id WHERE t.user_id=auth.uid() AND t.task_date IS NOT NULL AND (t.completed OR t.excluded_from_planner_at IS NULL)
)
SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.day,a.id),'[]'::jsonb) FROM (SELECT * FROM entries UNION ALL SELECT * FROM agenda) a;
$$;

NOTIFY pgrst,'reload schema';
COMMIT;
