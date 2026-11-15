BEGIN;

-- Receipts outlive deletion of the created quest so a late retry cannot recreate it.
CREATE TABLE public.companion_quest_creations (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  original_id uuid NOT NULL,
  created_id uuid NOT NULL UNIQUE,
  title text NOT NULL,
  day date NOT NULL,
  start_time time NOT NULL,
  minutes integer NOT NULL,
  zone text NOT NULL,
  revision text NOT NULL,
  undone boolean NOT NULL DEFAULT false,
  PRIMARY KEY (user_id, operation_id)
);
ALTER TABLE public.companion_quest_creations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companion_quest_creations FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.companion_second_session(
  p_operation uuid, p_action text, p_original uuid, p_title text,
  p_day date, p_time time, p_minutes integer, p_zone text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE
  uid uuid := auth.uid();
  receipt public.companion_quest_creations;
  original public.daily_tasks;
  added public.daily_tasks;
  starts timestamptz;
BEGIN
  IF uid IS NULL OR p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('status','save','undo')
    OR NOT EXISTS (SELECT FROM public.user_companion WHERE user_id=uid AND product_mode='cosmiq')
  THEN RAISE EXCEPTION 'Proposal unavailable'; END IF;
  -- Serialize retries and competing companion saves for the same user.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(uid::text),pg_catalog.hashtext('companion_second_session'));
  SELECT * INTO receipt FROM public.companion_quest_creations WHERE user_id=uid AND operation_id=p_operation;
  IF FOUND THEN
    IF (receipt.original_id,receipt.title,receipt.day,receipt.start_time,receipt.minutes,receipt.zone)
       IS DISTINCT FROM (p_original,p_title,p_day,p_time,p_minutes,p_zone)
    THEN RAISE EXCEPTION 'Proposal changed. Review it again.'; END IF;
    IF p_action IN ('status','save') AND NOT receipt.undone THEN
      SELECT * INTO added FROM public.daily_tasks WHERE id=receipt.created_id AND user_id=uid;
      IF NOT FOUND THEN RETURN jsonb_build_object('state','removed','id',receipt.created_id); END IF;
      IF md5(to_jsonb(added)::text)<>receipt.revision THEN
        RETURN jsonb_build_object('state','edited','id',receipt.created_id);
      END IF;
    END IF;
    IF p_action='undo' AND NOT receipt.undone THEN
      SELECT * INTO added FROM public.daily_tasks WHERE id=receipt.created_id AND user_id=uid FOR UPDATE;
      IF FOUND THEN
        IF md5(to_jsonb(added)::text) <> receipt.revision
          OR EXISTS (SELECT FROM public.subtasks WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.quest_calendar_links WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.quest_outlook_task_links WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.daily_tasks WHERE parent_template_id=added.id)
        THEN RAISE EXCEPTION 'The second session has changed. I left it in place.'; END IF;
        DELETE FROM public.daily_tasks WHERE id=receipt.created_id AND user_id=uid;
      END IF;
      UPDATE public.companion_quest_creations SET undone=true
        WHERE user_id=uid AND operation_id=p_operation RETURNING * INTO receipt;
    END IF;
  ELSE
    IF p_action='status' THEN RETURN jsonb_build_object('state','missing'); END IF;
    IF p_original IS NULL OR p_title IS NULL OR length(trim(p_title)) NOT BETWEEN 1 AND 160
      OR p_day IS NULL OR p_time IS NULL OR p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 840
      OR p_zone IS NULL OR NOT EXISTS (SELECT FROM pg_catalog.pg_timezone_names WHERE name=p_zone)
    THEN RAISE EXCEPTION 'Invalid proposal'; END IF;
    -- An undo can reach the server before a delayed save. Record the cancellation first.
    IF p_action='undo' THEN
      INSERT INTO public.companion_quest_creations(user_id,operation_id,original_id,created_id,title,day,start_time,minutes,zone,revision,undone)
        VALUES(uid,p_operation,p_original,gen_random_uuid(),p_title,p_day,p_time,p_minutes,p_zone,'',true);
      RETURN jsonb_build_object('state','undone');
    END IF;
    SELECT * INTO original FROM public.daily_tasks WHERE id=p_original AND user_id=uid FOR SHARE;
    IF NOT FOUND OR lower(trim(original.task_text))<>lower(trim(p_title)) THEN RAISE EXCEPTION 'The original quest changed. Review it again.'; END IF;
    starts := (p_day+p_time) AT TIME ZONE p_zone;
    IF starts <= now() OR EXISTS (
      SELECT FROM public.daily_tasks t
      WHERE t.user_id=uid AND t.task_date BETWEEN p_day-2 AND p_day+1 AND t.scheduled_time IS NOT NULL
        AND t.excluded_from_planner_at IS NULL AND coalesce(t.session_outcome,'') NOT IN ('moved','skipped')
        AND (NOT coalesce(t.completed,false) OR t.flexibility='fixed')
        AND ((t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone)) < starts+make_interval(mins=>p_minutes)
        AND CASE WHEN t.schedule_end_time IS NOT NULL AND t.schedule_end_time<>t.scheduled_time THEN
          ((t.task_date+CASE WHEN t.schedule_end_time<t.scheduled_time THEN 1 ELSE 0 END+t.schedule_end_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone))
          ELSE ((t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone))
            + make_interval(mins=>greatest(1,coalesce(t.estimated_duration,30))) END > starts
    ) THEN RAISE EXCEPTION 'That time is no longer available. Check the calendar again.'; END IF;
    INSERT INTO public.daily_tasks(user_id,task_text,task_date,scheduled_time,estimated_duration,difficulty,xp_reward,category,source,is_recurring,schedule_timezone)
      VALUES(uid,p_title,p_day,p_time,p_minutes,'medium',16,original.category,'manual',false,p_zone) RETURNING * INTO added;
    INSERT INTO public.companion_quest_creations(user_id,operation_id,original_id,created_id,title,day,start_time,minutes,zone,revision)
      VALUES(uid,p_operation,p_original,added.id,p_title,p_day,p_time,p_minutes,p_zone,md5(to_jsonb(added)::text)) RETURNING * INTO receipt;
  END IF;
  RETURN jsonb_build_object('state',CASE WHEN receipt.undone THEN 'undone' ELSE 'saved' END,'id',receipt.created_id);
END $$;
REVOKE ALL ON FUNCTION public.companion_second_session(uuid,text,uuid,text,date,time,integer,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_second_session(uuid,text,uuid,text,date,time,integer,text) TO authenticated;
COMMIT;
