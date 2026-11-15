BEGIN;
-- This same read supplies the choices and validates them again under row locks at confirmation.
CREATE FUNCTION public.companion_editable_blocks(p_zone text)
RETURNS TABLE(id uuid,title text,day date,at_time time,minutes integer,revision text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT t.id,t.task_text,t.task_date,t.scheduled_time,t.estimated_duration,md5(to_jsonb(t)::text)
 FROM public.daily_tasks t
 WHERE t.user_id=auth.uid() AND t.task_date BETWEEN (now() AT TIME ZONE p_zone)::date AND (now() AT TIME ZONE p_zone)::date+6
 AND (t.task_date+t.scheduled_time) AT TIME ZONE coalesce(t.schedule_timezone,p_zone)>now()
 AND (t.schedule_timezone IS NULL OR t.schedule_timezone=p_zone)
 AND NOT coalesce(t.completed,false) AND t.completed_at IS NULL AND t.session_outcome IS NULL
 AND NOT coalesce(t.is_recurring,false) AND t.parent_template_id IS NULL AND t.habit_source_id IS NULL
 AND t.manual_series_id IS NULL AND t.session_series_anchor IS NULL AND t.recurrence_pattern IS NULL
 AND t.flexibility <> 'fixed' AND NOT t.must_calendar_block AND NOT coalesce(t.is_anchor,false)
 AND NOT coalesce(t.is_milestone,false) AND t.excluded_from_planner_at IS NULL
 AND NOT EXISTS(SELECT FROM public.quest_calendar_links l WHERE l.task_id=t.id AND l.user_id=t.user_id)
 AND NOT EXISTS(SELECT FROM public.quest_outlook_task_links l WHERE l.task_id=t.id AND l.user_id=t.user_id)
 ORDER BY t.task_date,t.scheduled_time,t.id LIMIT 80;
$$;
CREATE FUNCTION public.companion_unschedule_blocks(p_zone text,p_blocks jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE expected integer; changed integer;
BEGIN
 IF auth.uid() IS NULL OR jsonb_typeof(p_blocks) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid proposal'; END IF;
 expected:=jsonb_array_length(p_blocks);
 IF expected NOT BETWEEN 1 AND 5 THEN RAISE EXCEPTION 'Invalid proposal size'; END IF;
 PERFORM t.id FROM public.daily_tasks t JOIN jsonb_to_recordset(p_blocks) AS b(id uuid,revision text) ON b.id=t.id
 WHERE t.user_id=auth.uid() ORDER BY t.id FOR UPDATE OF t;
 UPDATE public.daily_tasks t SET task_date=NULL,scheduled_time=NULL,schedule_end_time=NULL,schedule_timezone=NULL,source='inbox'
 FROM public.companion_editable_blocks(p_zone) e JOIN jsonb_to_recordset(p_blocks) AS b(id uuid,revision text)
 ON e.id=b.id AND e.revision=b.revision WHERE t.id=e.id AND t.user_id=auth.uid();
 GET DIAGNOSTICS changed=ROW_COUNT;
 IF changed<>expected THEN RAISE EXCEPTION 'Schedule changed. Review a fresh proposal.'; END IF;
 RETURN changed;
END;
$$;
REVOKE ALL ON FUNCTION public.companion_editable_blocks(text),public.companion_unschedule_blocks(text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.companion_editable_blocks(text),public.companion_unschedule_blocks(text,jsonb) TO authenticated;
COMMIT;
