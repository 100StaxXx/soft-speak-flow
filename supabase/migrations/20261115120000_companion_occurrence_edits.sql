BEGIN;
-- The template still appears as the first Agenda card. Keep its ordinary series hours separately
-- while that first card has a dated exception. Old clients spawning children get the ordinary hours too.
ALTER TABLE public.daily_tasks ADD COLUMN companion_series_schedule jsonb;
CREATE OR REPLACE FUNCTION public.cosmiq_refresh_quest_series() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE base jsonb;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.user_companion WHERE user_id=coalesce(NEW.user_id,OLD.user_id) AND product_mode='cosmiq') THEN RETURN coalesce(NEW,OLD); END IF;
 IF TG_OP='INSERT' THEN
  IF NEW.parent_template_id IS NOT NULL AND NOT coalesce(NEW.recurrence_override,false) THEN
    SELECT t.companion_series_schedule INTO base FROM public.daily_tasks t WHERE t.id=NEW.parent_template_id AND t.user_id=NEW.user_id;
    IF base IS NOT NULL THEN
      NEW.scheduled_time:=(base->>'time')::time;
      NEW.schedule_end_time:=(base->>'end')::time;
      NEW.estimated_duration:=(base->>'minutes')::integer;
    END IF;
  END IF;
  -- Older clients can attempt to spawn a session that has already moved.
  IF NEW.parent_template_id IS NOT NULL AND NOT coalesce(NEW.recurrence_override,false) AND EXISTS (
     SELECT 1 FROM public.daily_tasks t WHERE t.id=NEW.parent_template_id AND t.user_id=NEW.user_id
       AND t.session_series_anchor IS NOT NULL AND (NEW.task_date=t.task_date OR NOT public.cosmiq_quest_occurs(t,NEW.task_date)
       OR EXISTS(SELECT 1 FROM public.cosmiq_quest_occurrence_skips s WHERE s.user_id=t.user_id AND s.template_id=t.id AND s.occurrence_date=NEW.task_date))
  ) THEN RETURN NULL; END IF;
  IF NEW.schedule_timezone IS NOT NULL AND NEW.schedule_end_time IS NULL AND NEW.scheduled_time IS NOT NULL THEN NEW.schedule_end_time:=(NEW.scheduled_time+make_interval(mins=>coalesce(NEW.estimated_duration,30)))::time; END IF;
  RETURN NEW;
 END IF;
 IF TG_OP='DELETE' AND OLD.parent_template_id IS NOT NULL AND pg_trigger_depth()=1 THEN
  INSERT INTO public.cosmiq_quest_occurrence_skips(user_id,template_id,occurrence_date) VALUES(OLD.user_id,OLD.parent_template_id,OLD.task_date) ON CONFLICT DO NOTHING;
 END IF;
 IF TG_OP='DELETE' AND OLD.is_recurring THEN
  DELETE FROM public.daily_tasks WHERE parent_template_id=OLD.id AND user_id=OLD.user_id AND NOT completed AND NOT recurrence_override AND task_date>=CURRENT_DATE;
 ELSIF TG_OP='UPDATE' THEN
  IF OLD.is_recurring AND current_setting('cosmiq.first_time_exception',true)=OLD.id::text THEN
    RETURN NEW;
  END IF;
  IF OLD.companion_series_schedule IS NOT NULL AND
    (OLD.scheduled_time,OLD.estimated_duration,OLD.schedule_end_time,OLD.schedule_timezone,OLD.is_recurring)
    IS DISTINCT FROM (NEW.scheduled_time,NEW.estimated_duration,NEW.schedule_end_time,NEW.schedule_timezone,NEW.is_recurring) THEN
    NEW.companion_series_schedule:=NULL;
  END IF;
  IF OLD.parent_template_id IS NOT NULL AND NEW.task_date IS DISTINCT FROM OLD.task_date THEN
   INSERT INTO public.cosmiq_quest_occurrence_skips(user_id,template_id,occurrence_date) VALUES(OLD.user_id,OLD.parent_template_id,OLD.task_date) ON CONFLICT DO NOTHING;
  END IF;
  IF NEW.schedule_timezone IS NOT NULL AND (NEW.scheduled_time,NEW.estimated_duration) IS DISTINCT FROM (OLD.scheduled_time,OLD.estimated_duration) THEN NEW.schedule_end_time:=(NEW.scheduled_time+make_interval(mins=>coalesce(NEW.estimated_duration,30)))::time; END IF;
  IF NEW.parent_template_id IS NOT NULL AND (NEW.task_text,NEW.scheduled_time,NEW.estimated_duration,NEW.task_date,NEW.flexibility) IS DISTINCT FROM (OLD.task_text,OLD.scheduled_time,OLD.estimated_duration,OLD.task_date,OLD.flexibility) THEN NEW.recurrence_override:=true; END IF;
  IF OLD.is_recurring AND NEW.task_date IS DISTINCT FROM OLD.task_date THEN
   IF current_setting('cosmiq.single_session_id',true)=OLD.id::text THEN RETURN NEW; END IF;
   NEW.session_series_anchor:=NULL;
  END IF;
  IF OLD.is_recurring AND (NEW.task_text,NEW.scheduled_time,NEW.estimated_duration,NEW.recurrence_pattern,NEW.recurrence_days,NEW.recurrence_month_days,NEW.recurrence_custom_period,NEW.recurrence_end_date,NEW.flexibility,NEW.task_date) IS DISTINCT FROM (OLD.task_text,OLD.scheduled_time,OLD.estimated_duration,OLD.recurrence_pattern,OLD.recurrence_days,OLD.recurrence_month_days,OLD.recurrence_custom_period,OLD.recurrence_end_date,OLD.flexibility,OLD.task_date) THEN
   DELETE FROM public.daily_tasks WHERE parent_template_id=OLD.id AND user_id=OLD.user_id AND NOT completed AND NOT recurrence_override AND task_date>=CURRENT_DATE;
  END IF;
 END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;


CREATE FUNCTION public.companion_move_first(p_id uuid,p_day date,p_from time,p_to time,p_minutes integer,p_title text,p_zone text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); q public.daily_tasks; base jsonb; restoring boolean; ends time;
BEGIN
  IF uid IS NULL OR p_to IS NULL OR p_from IS NULL OR NOT EXISTS(SELECT FROM public.user_companion WHERE user_id=uid AND product_mode='cosmiq')
    THEN RAISE EXCEPTION 'Session unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(uid::text),hashtext('quest-recurrence'));
  SELECT * INTO q FROM public.daily_tasks WHERE user_id=uid AND id=p_id FOR UPDATE;
  IF NOT FOUND OR q.is_recurring IS NOT TRUE OR q.parent_template_id IS NOT NULL OR q.habit_source_id IS NOT NULL OR q.completed
    OR q.session_outcome IS NOT NULL OR q.excluded_from_planner_at IS NOT NULL OR q.task_date IS DISTINCT FROM p_day
    OR q.scheduled_time IS DISTINCT FROM p_from OR q.task_text IS DISTINCT FROM p_title OR q.estimated_duration IS DISTINCT FROM p_minutes
    OR (q.schedule_timezone IS NOT NULL AND q.schedule_timezone IS DISTINCT FROM p_zone)
    OR EXISTS(SELECT FROM public.quest_calendar_links WHERE task_id=p_id) OR EXISTS(SELECT FROM public.quest_outlook_task_links WHERE task_id=p_id)
    THEN RETURN 'changed'; END IF;
  base:=coalesce(q.companion_series_schedule,jsonb_build_object('time',q.scheduled_time,'end',q.schedule_end_time,
    'minutes',q.estimated_duration,'anchor',q.session_series_anchor));
  restoring:=(base->>'time')::time=p_to;
  ends:=CASE WHEN restoring THEN (base->>'end')::time WHEN q.schedule_end_time IS NOT NULL
    THEN (p_to+(q.schedule_end_time-q.scheduled_time))::time END;
  PERFORM set_config('cosmiq.first_time_exception',p_id::text,true);
  UPDATE public.daily_tasks SET scheduled_time=p_to,schedule_end_time=ends,
    companion_series_schedule=CASE WHEN NOT restoring THEN base END,
    session_series_anchor=CASE WHEN restoring THEN (base->>'anchor')::date ELSE coalesce(q.session_series_anchor,q.task_date) END
    WHERE id=p_id AND user_id=uid;
  PERFORM set_config('cosmiq.first_time_exception','',true);
  RETURN 'applied';
END $$;
REVOKE ALL ON FUNCTION public.companion_move_first(uuid,date,time,time,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_move_first(uuid,date,time,time,integer,text,text) TO authenticated;
COMMIT;
