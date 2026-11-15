BEGIN;
CREATE TABLE public.companion_schedule_edits (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL, task_id uuid NOT NULL,
  request jsonb NOT NULL, previous jsonb NOT NULL, revision text NOT NULL, undone boolean NOT NULL DEFAULT false,
  PRIMARY KEY(user_id,operation_id)
);
ALTER TABLE public.companion_schedule_edits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companion_schedule_edits FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.companion_combined_edit(p_operation uuid,p_action text,p_task uuid,p_day date,p_from time,p_old_minutes integer,
 p_to time,p_minutes integer,p_reminder integer,p_zone text,p_revision text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE uid uuid:=auth.uid(); q public.daily_tasks; row_before public.daily_tasks; receipt public.companion_schedule_edits;
  request jsonb:=jsonb_build_array(p_task,p_day,p_from,p_old_minutes,p_to,p_minutes,p_reminder,p_zone,p_revision);
  target time; minutes integer; starts timestamptz; offsets integer[]; rev text;
BEGIN
  IF uid IS NULL OR p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('inspect','save','status','undo','cancel')
    OR NOT EXISTS(SELECT FROM public.user_companion WHERE user_id=uid AND product_mode='cosmiq') THEN RAISE EXCEPTION 'Edit unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(uid::text),hashtext('companion_second_session'));
  SELECT * INTO receipt FROM public.companion_schedule_edits WHERE user_id=uid AND operation_id=p_operation;
  IF FOUND AND request IS DISTINCT FROM receipt.request THEN RAISE EXCEPTION 'The proposal changed'; END IF;
  IF receipt.undone THEN RETURN jsonb_build_object('state','undone'); END IF;
  IF p_action='cancel' AND receipt.operation_id IS NULL THEN
    INSERT INTO public.companion_schedule_edits VALUES(uid,p_operation,p_task,request,'{}','',true);
    RETURN jsonb_build_object('state','undone');
  END IF;
  IF p_action='status' AND receipt.operation_id IS NULL THEN RETURN jsonb_build_object('state','missing'); END IF;
  SELECT * INTO q FROM public.daily_tasks WHERE id=p_task AND user_id=uid FOR UPDATE;
  IF NOT FOUND OR q.completed OR q.is_recurring OR q.session_outcome IS NOT NULL OR q.excluded_from_planner_at IS NOT NULL
    OR q.habit_source_id IS NOT NULL OR q.task_date IS DISTINCT FROM p_day OR (q.schedule_timezone IS NOT NULL AND q.schedule_timezone<>p_zone)
    OR EXISTS(SELECT FROM public.quest_calendar_links WHERE task_id=p_task) OR EXISTS(SELECT FROM public.quest_outlook_task_links WHERE task_id=p_task)
    THEN RETURN jsonb_build_object('state','changed'); END IF;
  rev:=md5(to_jsonb(q)::text);
  IF receipt.operation_id IS NOT NULL THEN
    IF receipt.revision<>rev THEN RETURN jsonb_build_object('state','changed'); END IF;
    IF p_action<>'undo' THEN RETURN jsonb_build_object('state','saved'); END IF;
    row_before:=jsonb_populate_record(NULL::public.daily_tasks,receipt.previous);
    target:=row_before.scheduled_time; minutes:=coalesce(row_before.estimated_duration,30);
  ELSE
    IF p_action='undo' THEN RETURN jsonb_build_object('state','missing'); END IF;
    IF q.scheduled_time IS DISTINCT FROM p_from OR coalesce(q.estimated_duration,30) IS DISTINCT FROM p_old_minutes
      THEN RETURN jsonb_build_object('state','changed'); END IF;
    IF p_action='inspect' THEN RETURN jsonb_build_object('state','offered','revision',rev); END IF;
    IF rev IS DISTINCT FROM p_revision OR p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 840 OR p_reminder IS NULL OR p_reminder NOT BETWEEN 1 AND 10080
       OR p_to IS NULL OR p_zone IS NULL THEN RETURN jsonb_build_object('state','changed'); END IF;
    target:=p_to; minutes:=p_minutes;
  END IF;
  starts:=(p_day+target) AT TIME ZONE p_zone;
  IF EXISTS(SELECT FROM public.daily_tasks t WHERE t.user_id=uid AND t.id<>q.id AND t.task_date BETWEEN p_day-2 AND p_day+1
      AND t.scheduled_time IS NOT NULL AND t.excluded_from_planner_at IS NULL AND coalesce(t.session_outcome,'') NOT IN ('skipped','moved')
      AND (NOT coalesce(t.completed,false) OR t.flexibility='fixed')
      AND ((t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone)) < starts+make_interval(mins=>minutes)
      AND CASE WHEN t.schedule_end_time IS NOT NULL AND t.schedule_end_time<>t.scheduled_time THEN
        ((t.task_date+CASE WHEN t.schedule_end_time<t.scheduled_time THEN 1 ELSE 0 END+t.schedule_end_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone))
        ELSE ((t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone))+make_interval(mins=>coalesce(t.estimated_duration,30)) END > starts)
    THEN RETURN jsonb_build_object('state','conflict'); END IF;
  IF p_action='undo' THEN
    UPDATE public.daily_tasks SET scheduled_time=row_before.scheduled_time,schedule_end_time=row_before.schedule_end_time,
      estimated_duration=row_before.estimated_duration,reminder_enabled=row_before.reminder_enabled,reminder_offsets_minutes=row_before.reminder_offsets_minutes,
      reminder_minutes_before=row_before.reminder_minutes_before,reminder_sent=row_before.reminder_sent,
      reminder_sent_offsets_minutes=row_before.reminder_sent_offsets_minutes WHERE id=q.id AND user_id=uid;
    UPDATE public.companion_schedule_edits SET undone=true WHERE user_id=uid AND operation_id=p_operation;
    RETURN jsonb_build_object('state','undone');
  END IF;
  offsets:=CASE WHEN q.reminder_enabled THEN CASE WHEN cardinality(q.reminder_offsets_minutes)>0 THEN q.reminder_offsets_minutes ELSE ARRAY[coalesce(q.reminder_minutes_before,15)] END ELSE ARRAY[]::int[] END;
  offsets:=ARRAY(SELECT DISTINCT n FROM unnest(array_append(offsets,p_reminder)) n ORDER BY n);
  IF cardinality(offsets)>5 THEN RETURN jsonb_build_object('state','full'); END IF;
  row_before:=q;
  UPDATE public.daily_tasks SET scheduled_time=target,estimated_duration=minutes,
    schedule_end_time=CASE WHEN schedule_end_time IS NOT NULL THEN (target+make_interval(mins=>minutes))::time END,
    reminder_enabled=true,reminder_minutes_before=offsets[1],reminder_offsets_minutes=offsets,reminder_sent=false,reminder_sent_offsets_minutes='{}'
    WHERE id=q.id AND user_id=uid RETURNING * INTO q;
  INSERT INTO public.companion_schedule_edits VALUES(uid,p_operation,q.id,request,
    jsonb_build_object('scheduled_time',row_before.scheduled_time,'schedule_end_time',row_before.schedule_end_time,
    'estimated_duration',row_before.estimated_duration,'reminder_enabled',row_before.reminder_enabled,'reminder_minutes_before',row_before.reminder_minutes_before,
    'reminder_offsets_minutes',row_before.reminder_offsets_minutes,'reminder_sent',row_before.reminder_sent,'reminder_sent_offsets_minutes',row_before.reminder_sent_offsets_minutes),
    md5(to_jsonb(q)::text),false);
  RETURN jsonb_build_object('state','saved');
END $$;
REVOKE ALL ON FUNCTION public.companion_combined_edit(uuid,text,uuid,date,time,integer,time,integer,integer,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_combined_edit(uuid,text,uuid,date,time,integer,time,integer,integer,text,text) TO authenticated;
COMMIT;
