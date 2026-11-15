BEGIN;
ALTER TABLE public.companion_quest_creations ADD COLUMN review_pending boolean NOT NULL DEFAULT false, ADD COLUMN recorded_at timestamptz NOT NULL DEFAULT clock_timestamp();
ALTER TABLE public.daily_tasks ADD COLUMN companion_creation_operation uuid;
ALTER TABLE public.daily_tasks ADD CONSTRAINT companion_creation_identity CHECK (companion_creation_operation IS NULL OR companion_creation_operation=id);

-- Capture the inserted row before another device can change it. Retain the receipt after Undo.
CREATE TABLE public.companion_booking_revisions (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id uuid NOT NULL,
  revision text NOT NULL,
  PRIMARY KEY(user_id,task_id)
);
ALTER TABLE public.companion_booking_revisions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companion_booking_revisions FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.companion_link_practice(p_user uuid,p_original uuid,p_copy uuid)
RETURNS void LANGUAGE sql SET search_path='' AS $$
  UPDATE public.epic_milestones m SET
    linked_task_ids=CASE WHEN p_original=ANY(m.linked_task_ids) AND NOT p_copy=ANY(m.linked_task_ids)
      THEN array_append(m.linked_task_ids,p_copy) ELSE m.linked_task_ids END,
    helper_task_ids=CASE WHEN p_original=ANY(m.helper_task_ids) AND NOT p_copy=ANY(m.helper_task_ids)
      THEN array_append(m.helper_task_ids,p_copy) ELSE m.helper_task_ids END
  FROM public.daily_tasks original, public.epics e
  WHERE original.id=p_original AND original.user_id=p_user AND e.id=original.epic_id AND e.status='active'
    AND m.user_id=p_user AND m.epic_id=e.id AND m.completed_at IS NULL
    AND (p_original=ANY(m.linked_task_ids) OR p_original=ANY(m.helper_task_ids));
$$;
REVOKE ALL ON FUNCTION public.companion_link_practice(uuid,uuid,uuid) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.companion_review_campaign() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE campaign uuid;
BEGIN
  SELECT t.epic_id INTO campaign FROM public.companion_quest_creations r JOIN public.daily_tasks t ON t.id=r.original_id AND t.user_id=r.user_id
   WHERE r.user_id=NEW.user_id AND r.operation_id=NEW.id AND r.review_pending AND NOT r.undone;
  IF FOUND THEN NEW.epic_id:=campaign; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER companion_review_campaign BEFORE INSERT ON public.daily_tasks FOR EACH ROW
  WHEN (NEW.companion_creation_operation IS NOT NULL) EXECUTE FUNCTION public.companion_review_campaign();
REVOKE ALL ON FUNCTION public.companion_review_campaign() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.companion_record_booking() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE r public.companion_quest_creations;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text),hashtext('companion_second_session'));
  SELECT * INTO r FROM public.companion_quest_creations WHERE user_id=NEW.user_id AND operation_id=NEW.id;
  IF FOUND THEN
    IF r.undone OR NOT r.review_pending THEN RAISE EXCEPTION 'This proposal is closed. Check Agenda.'; END IF;
    PERFORM public.companion_link_practice(NEW.user_id,r.original_id,NEW.id);
    UPDATE public.companion_quest_creations SET review_pending=false,
      revision=CASE WHEN (NEW.task_text,NEW.task_date,NEW.scheduled_time,NEW.estimated_duration) IS DISTINCT FROM
        (r.title,r.day,r.start_time,r.minutes) THEN 'revised in review' ELSE md5(to_jsonb(NEW)::text) END
      WHERE user_id=r.user_id AND operation_id=r.operation_id;
  END IF;
  INSERT INTO public.companion_booking_revisions VALUES(NEW.user_id,NEW.id,md5(to_jsonb(NEW)::text));
  RETURN NEW;
END $$;
CREATE TRIGGER companion_record_booking AFTER INSERT ON public.daily_tasks FOR EACH ROW
  WHEN (NEW.companion_creation_operation IS NOT NULL) EXECUTE FUNCTION public.companion_record_booking();
REVOKE ALL ON FUNCTION public.companion_record_booking() FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.companion_undo_booking(p_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET timezone='UTC' AS $$
DECLARE uid uuid:=auth.uid(); quest public.daily_tasks; initial text;
BEGIN
  SELECT revision INTO initial FROM public.companion_booking_revisions WHERE user_id=uid AND task_id=p_id;
  IF NOT FOUND THEN RETURN 'unverified'; END IF;
  SELECT * INTO quest FROM public.daily_tasks WHERE user_id=uid AND id=p_id FOR UPDATE;
  IF NOT FOUND THEN RETURN 'removed'; END IF;
  IF md5(to_jsonb(quest)::text)<>initial OR EXISTS(SELECT FROM public.task_attachments WHERE task_id=p_id)
    OR EXISTS(SELECT FROM public.subtasks WHERE task_id=p_id) OR EXISTS(SELECT FROM public.quest_calendar_links WHERE task_id=p_id)
    OR EXISTS(SELECT FROM public.quest_outlook_task_links WHERE task_id=p_id) OR EXISTS(SELECT FROM public.daily_tasks WHERE parent_template_id=p_id)
  THEN RETURN 'edited'; END IF;
  DELETE FROM public.daily_tasks WHERE user_id=uid AND id=p_id;
  RETURN 'removed';
END $$;
REVOKE ALL ON FUNCTION public.companion_undo_booking(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_undo_booking(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.companion_second_session(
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
  IF uid IS NULL OR p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('status','save','undo','review','cancel')
    OR NOT EXISTS (SELECT FROM public.user_companion WHERE user_id=uid AND product_mode='cosmiq')
  THEN RAISE EXCEPTION 'Proposal unavailable'; END IF;
  -- Serialize retries and competing companion saves for the same user.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext(uid::text),pg_catalog.hashtext('companion_second_session'));
  SELECT * INTO receipt FROM public.companion_quest_creations WHERE user_id=uid AND operation_id=p_operation;
  IF FOUND THEN
    IF (receipt.original_id,receipt.title,receipt.day,receipt.start_time,receipt.minutes,receipt.zone)
       IS DISTINCT FROM (p_original,p_title,p_day,p_time,p_minutes,p_zone)
    THEN RAISE EXCEPTION 'Proposal changed. Review it again.'; END IF;
    IF receipt.review_pending AND NOT receipt.undone THEN
      IF p_action IN ('cancel','undo') THEN
        UPDATE public.companion_quest_creations SET undone=true, review_pending=false WHERE user_id=uid AND operation_id=p_operation;
        RETURN jsonb_build_object('state','undone');
      END IF;
      RETURN jsonb_build_object('state','reviewing');
    END IF;
    IF p_action IN ('status','save','cancel','review') AND NOT receipt.undone THEN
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
          OR EXISTS (SELECT FROM public.task_attachments WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.subtasks WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.quest_calendar_links WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.quest_outlook_task_links WHERE task_id=added.id)
          OR EXISTS (SELECT FROM public.daily_tasks WHERE parent_template_id=added.id)
        THEN RAISE EXCEPTION 'The second session has changed. I left it in place.'; END IF;
        UPDATE public.epic_milestones SET linked_task_ids=array_remove(linked_task_ids,added.id),helper_task_ids=array_remove(helper_task_ids,added.id)
          WHERE user_id=uid AND (added.id=ANY(linked_task_ids) OR added.id=ANY(helper_task_ids));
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
    IF p_action IN ('undo','cancel') THEN
      INSERT INTO public.companion_quest_creations(user_id,operation_id,original_id,created_id,title,day,start_time,minutes,zone,revision,undone)
        VALUES(uid,p_operation,p_original,gen_random_uuid(),p_title,p_day,p_time,p_minutes,p_zone,'',true);
      RETURN jsonb_build_object('state','undone');
    END IF;
    SELECT * INTO original FROM public.daily_tasks WHERE id=p_original AND user_id=uid FOR SHARE;
    IF NOT FOUND OR lower(trim(original.task_text))<>lower(trim(p_title)) THEN RAISE EXCEPTION 'The original quest changed. Review it again.'; END IF;
    IF p_action='review' THEN
      INSERT INTO public.companion_quest_creations(user_id,operation_id,original_id,created_id,title,day,start_time,minutes,zone,revision,review_pending)
        VALUES(uid,p_operation,p_original,p_operation,p_title,p_day,p_time,p_minutes,p_zone,'',true);
      RETURN jsonb_build_object('state','reviewing');
    END IF;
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
    INSERT INTO public.daily_tasks(user_id,task_text,task_date,scheduled_time,estimated_duration,difficulty,xp_reward,category,epic_id,source,is_recurring,schedule_timezone)
      VALUES(uid,p_title,p_day,p_time,p_minutes,'medium',16,original.category,original.epic_id,'manual',false,p_zone) RETURNING * INTO added;
    PERFORM public.companion_link_practice(uid,original.id,added.id);
    INSERT INTO public.companion_quest_creations(user_id,operation_id,original_id,created_id,title,day,start_time,minutes,zone,revision)
      VALUES(uid,p_operation,p_original,added.id,p_title,p_day,p_time,p_minutes,p_zone,md5(to_jsonb(added)::text)) RETURNING * INTO receipt;
  END IF;
  RETURN jsonb_build_object('state',CASE WHEN receipt.undone THEN 'undone' ELSE 'saved' END,'id',receipt.created_id);
END $$;

CREATE FUNCTION public.companion_last_second_session() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('operation',operation_id,'original',original_id,'title',title,'date',day,'time',to_char(start_time,'HH24:MI'),
    'duration',minutes,'zone',zone,'phase',CASE WHEN undone THEN 'undone' WHEN review_pending THEN 'reviewing' ELSE 'saved' END)
  FROM public.companion_quest_creations WHERE user_id=auth.uid() ORDER BY recorded_at DESC,operation_id DESC LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.companion_last_second_session() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_last_second_session() TO authenticated;

CREATE TABLE public.companion_reminder_changes (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  operation_id uuid NOT NULL,
  task_id uuid NOT NULL,
  minutes integer NOT NULL,
  previous jsonb NOT NULL,
  applied jsonb NOT NULL,
  undone boolean NOT NULL DEFAULT false,
  PRIMARY KEY(user_id,operation_id)
);
ALTER TABLE public.companion_reminder_changes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.companion_reminder_changes FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.companion_reminder_change(p_operation uuid,p_id uuid,p_action text,p_day date,p_time time,p_minutes integer)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); q public.daily_tasks; r public.companion_reminder_changes; current_settings jsonb;
  offsets integer[]; applied jsonb;
BEGIN
  IF uid IS NULL OR p_operation IS NULL OR p_action IS NULL OR p_action NOT IN ('add','undo','status','cancel')
    OR NOT EXISTS(SELECT FROM public.user_companion WHERE user_id=uid AND product_mode='cosmiq') THEN RAISE EXCEPTION 'Change unavailable'; END IF;
  PERFORM pg_advisory_xact_lock(hashtext(uid::text),hashtext(p_operation::text));
  SELECT * INTO r FROM public.companion_reminder_changes WHERE user_id=uid AND operation_id=p_operation;
  IF FOUND AND (r.task_id IS DISTINCT FROM p_id OR (p_action='add' AND r.minutes IS DISTINCT FROM p_minutes)) THEN RAISE EXCEPTION 'Proposal changed'; END IF;
  IF r.undone THEN RETURN 'undone'; END IF;
  IF r.operation_id IS NULL AND p_action IN ('undo','status') THEN RETURN 'missing'; END IF;
  IF r.operation_id IS NULL AND p_action='cancel' THEN
    IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 10080 THEN RAISE EXCEPTION 'Invalid reminder'; END IF;
    INSERT INTO public.companion_reminder_changes VALUES(uid,p_operation,p_id,p_minutes,'null','null',true);
    RETURN 'undone';
  END IF;
  SELECT * INTO q FROM public.daily_tasks WHERE user_id=uid AND id=p_id FOR UPDATE;
  IF NOT FOUND OR q.completed OR q.excluded_from_planner_at IS NOT NULL OR q.session_outcome IS NOT NULL
     OR q.is_recurring OR q.habit_source_id IS NOT NULL THEN RETURN 'changed'; END IF;
  current_settings:=jsonb_build_array(q.reminder_enabled,q.reminder_minutes_before,q.reminder_offsets_minutes);
  IF r.operation_id IS NOT NULL THEN
    IF current_settings IS DISTINCT FROM r.applied THEN RETURN 'changed'; END IF;
    IF p_action IN ('add','status','cancel') THEN RETURN 'added'; END IF;
    offsets:=CASE WHEN r.previous->2<>'null'::jsonb THEN ARRAY(SELECT value::integer FROM jsonb_array_elements_text(r.previous->2)) END;
    UPDATE public.daily_tasks SET reminder_enabled=(r.previous->>0)::boolean,reminder_minutes_before=(r.previous->>1)::integer,
      reminder_offsets_minutes=offsets,reminder_sent_offsets_minutes=array_remove(reminder_sent_offsets_minutes,r.minutes)
      WHERE id=q.id AND user_id=uid;
    UPDATE public.companion_reminder_changes SET undone=true WHERE operation_id=p_operation AND user_id=uid;
    RETURN 'undone';
  END IF;
  IF p_minutes IS NULL OR p_minutes NOT BETWEEN 1 AND 10080 OR q.task_date IS DISTINCT FROM p_day OR q.scheduled_time IS DISTINCT FROM p_time
    THEN RETURN 'changed'; END IF;
  offsets:=CASE WHEN q.reminder_enabled THEN CASE WHEN cardinality(q.reminder_offsets_minutes)>0 THEN q.reminder_offsets_minutes
      ELSE ARRAY[coalesce(q.reminder_minutes_before,15)] END ELSE ARRAY[]::integer[] END;
  IF p_minutes=ANY(offsets) THEN RETURN 'existing'; END IF;
  IF cardinality(offsets)>=5 THEN RETURN 'full'; END IF;
  offsets:=ARRAY(SELECT DISTINCT n FROM unnest(array_append(offsets,p_minutes)) n ORDER BY n);
  UPDATE public.daily_tasks SET reminder_enabled=true,reminder_offsets_minutes=offsets,reminder_minutes_before=offsets[1],reminder_sent=false
    WHERE id=q.id AND user_id=uid;
  applied:=jsonb_build_array(true,offsets[1],offsets);
  INSERT INTO public.companion_reminder_changes VALUES(uid,p_operation,q.id,p_minutes,current_settings,applied,false);
  RETURN 'added';
END $$;
REVOKE ALL ON FUNCTION public.companion_reminder_change(uuid,uuid,text,date,time,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_reminder_change(uuid,uuid,text,date,time,integer) TO authenticated;
COMMIT;
