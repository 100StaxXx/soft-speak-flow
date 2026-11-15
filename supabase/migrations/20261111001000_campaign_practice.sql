BEGIN;
ALTER TABLE public.epic_milestones ADD COLUMN helper_habit_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN helper_task_ids uuid[] NOT NULL DEFAULT '{}', ADD COLUMN practice_instruction text CHECK(length(practice_instruction)<=600),
  ADD COLUMN outcome_prompt_dismissed_at timestamptz,
  ADD COLUMN outcome_prompt_dismissed boolean NOT NULL DEFAULT false,
  ADD CHECK (NOT helper_habit_ids && linked_habit_ids), ADD CHECK (NOT helper_task_ids && linked_task_ids);
CREATE FUNCTION public.validate_milestone_helpers() RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF EXISTS (SELECT FROM unnest(NEW.helper_habit_ids) AS helper(habit_id) WHERE NOT EXISTS (
    SELECT FROM public.epic_habits eh JOIN public.habits h ON h.id=eh.habit_id
    WHERE eh.epic_id=NEW.epic_id AND h.id=helper.habit_id AND h.user_id=NEW.user_id)) THEN
    RAISE EXCEPTION 'Preparation rituals must belong to this campaign.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.validate_milestone_helpers() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_milestone_helpers BEFORE INSERT OR UPDATE OF helper_habit_ids ON public.epic_milestones
FOR EACH ROW EXECUTE FUNCTION public.validate_milestone_helpers();
CREATE OR REPLACE FUNCTION public.create_manual_campaign_with_milestones(p_plan jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  owner_id uuid := auth.uid();
  campaign uuid := (p_plan->>'id')::uuid;
  definitions jsonb := p_plan->'milestones';
  signature text := md5(definitions::text);
  previous_signature text;
  result jsonb;
  item jsonb;
  linked uuid[];
  helpers uuid[];
  deadline date;
  target integer;
  available integer;
  item_index integer := 0;
BEGIN
  IF owner_id IS NULL THEN RAISE EXCEPTION 'Sign in before saving your campaign.'; END IF;
  IF jsonb_typeof(definitions) IS DISTINCT FROM 'array' OR jsonb_array_length(definitions) NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Choose between 1 and 100 milestones.';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('manual-campaign:' || owner_id::text, 0));
  SELECT manual_milestone_request INTO previous_signature FROM public.epics WHERE id=campaign AND user_id=owner_id;
  IF FOUND AND previous_signature IS DISTINCT FROM signature THEN
    RAISE EXCEPTION 'This campaign was already saved with different milestones.';
  END IF;
  result := public.create_manual_campaign(p_plan);
  IF previous_signature = signature THEN RETURN result; END IF;
  FOR item IN SELECT value FROM jsonb_array_elements(definitions) LOOP
    deadline := (item->>'target_date')::date;
    target := (item->>'target_count')::integer;
    IF length(trim(COALESCE(item->>'title',''))) NOT BETWEEN 1 AND 200 OR length(COALESCE(item->>'done_when','')) > 2000
      OR (deadline IS NOT NULL AND deadline NOT BETWEEN (p_plan->>'start_date')::date AND (p_plan->>'end_date')::date)
      OR jsonb_typeof(item->'task_positions') IS DISTINCT FROM 'array' THEN
      RAISE EXCEPTION 'Check the milestone name, date, and supporting tasks.';
    END IF;
    SELECT COALESCE(array_agg(DISTINCT t.id),'{}'), count(DISTINCT t.id) FILTER (WHERE deadline IS NULL OR t.task_date <= deadline)
      INTO linked,available FROM jsonb_array_elements_text(item->'task_positions') AS pos(i)
      JOIN public.daily_tasks t ON t.epic_id=campaign AND t.user_id=owner_id AND t.sort_order=pos.i::integer;
    IF cardinality(linked) <> jsonb_array_length(item->'task_positions') OR target IS NOT NULL AND target NOT BETWEEN 1 AND available THEN
      RAISE EXCEPTION 'Check how many linked tasks fit by the milestone date.';
    END IF;
    SELECT COALESCE(array_agg(DISTINCT t.id),'{}') INTO helpers
      FROM jsonb_array_elements_text(COALESCE(item->'helper_positions','[]')) pos(i)
      JOIN public.daily_tasks t ON t.epic_id=campaign AND t.user_id=owner_id AND t.sort_order=pos.i::integer;
    IF cardinality(helpers) <> jsonb_array_length(COALESCE(item->'helper_positions','[]')) OR helpers && linked THEN
      RAISE EXCEPTION 'Check the preparation task links.';
    END IF;
    INSERT INTO public.epic_milestones(id,epic_id,user_id,title,done_when,target_date,helper_task_ids,linked_task_ids,measure_kind,
      target_value,unit,auto_complete,sort_order,milestone_percent,is_postcard_milestone)
    VALUES ((item->>'id')::uuid,campaign,owner_id,trim(item->>'title'),nullif(trim(item->>'done_when'),''),deadline,helpers,linked,
      CASE WHEN target IS NULL THEN 'manual' ELSE 'task_completions' END,target,CASE WHEN target IS NOT NULL THEN 'tasks' END,
      target IS NOT NULL,item_index,ceil((item_index+1)*100.0/jsonb_array_length(definitions))::integer,false);
    item_index := item_index+1;
  END LOOP;
  UPDATE public.epics SET manual_milestone_request=signature WHERE id=campaign AND user_id=owner_id;
  RETURN jsonb_set(result,'{epic}',(SELECT to_jsonb(e) FROM public.epics e WHERE e.id=campaign AND e.user_id=owner_id));
END;
$$;
CREATE OR REPLACE FUNCTION public.save_cosmiq_goal_milestone(p_epic_id uuid, p_milestone_id uuid, p_details jsonb, p_request_id uuid DEFAULT NULL)
RETURNS public.epic_milestones LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_row public.epic_milestones; v_percent integer; v_links uuid[]; v_target numeric; v_current numeric; v_auto boolean; v_kind text;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_companion WHERE user_id=auth.uid() AND product_mode='cosmiq') THEN RAISE EXCEPTION 'Cosmiq sign-in required'; END IF;
  PERFORM 1 FROM public.epics WHERE id=p_epic_id AND (user_id=auth.uid() OR EXISTS (SELECT 1 FROM public.epic_members WHERE epic_id=p_epic_id AND user_id=auth.uid()));
  IF NOT FOUND THEN RAISE EXCEPTION 'Goal not found'; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_epic_id::text,0));
  IF trim(COALESCE(p_details->>'title',''))='' THEN RAISE EXCEPTION 'A milestone name is required'; END IF;
  SELECT COALESCE(array_agg(value::uuid),'{}') INTO v_links FROM jsonb_array_elements_text(COALESCE(p_details->'linked_habit_ids','[]'));
  IF EXISTS (SELECT 1 FROM unnest(v_links) h(id) WHERE NOT EXISTS (SELECT 1 FROM public.habits h2 JOIN public.epic_habits eh ON eh.habit_id=h2.id WHERE h2.id=h.id AND h2.user_id=auth.uid() AND eh.epic_id=p_epic_id)) THEN RAISE EXCEPTION 'Linked rituals must belong to this goal and account'; END IF;
  v_target := NULLIF(p_details->>'target_value','')::numeric;
  v_current := COALESCE((p_details->>'current_value')::numeric,0);
  v_auto := COALESCE((p_details->>'auto_complete')::boolean,false);
  v_kind := COALESCE(p_details->>'measure_kind','manual');
  IF v_auto AND v_target IS NULL THEN RAISE EXCEPTION 'Automatic completion requires a target'; END IF;
  IF v_kind='ritual_completions' THEN
    IF cardinality(v_links)=0 THEN RAISE EXCEPTION 'Choose a supporting ritual'; END IF;
    SELECT count(DISTINCT (hc.habit_id,hc.date)) INTO v_current FROM public.habit_completions hc JOIN public.epics e ON e.id=p_epic_id
      WHERE hc.user_id=auth.uid() AND hc.habit_id=ANY(v_links) AND hc.completed_at IS NOT NULL AND hc.date >= e.start_date::date;
  END IF;
  IF p_milestone_id IS NULL AND p_request_id IS NOT NULL THEN
    SELECT * INTO v_row FROM public.epic_milestones WHERE id=p_request_id AND epic_id=p_epic_id AND user_id=auth.uid();
    IF FOUND THEN p_milestone_id := v_row.id; END IF;
  END IF;
  IF p_milestone_id IS NULL THEN
    SELECT n INTO v_percent FROM generate_series(1,100) n WHERE NOT EXISTS(SELECT 1 FROM public.epic_milestones WHERE epic_id=p_epic_id AND user_id=auth.uid() AND milestone_percent=n) ORDER BY n LIMIT 1;
    IF v_percent IS NULL THEN RAISE EXCEPTION 'This goal already has 100 milestones'; END IF;
    INSERT INTO public.epic_milestones(id,epic_id,user_id,title,milestone_percent,sort_order,is_postcard_milestone)
      VALUES(COALESCE(p_request_id,gen_random_uuid()),p_epic_id,auth.uid(),trim(p_details->>'title'),v_percent,COALESCE((SELECT max(COALESCE(sort_order,phase_order,milestone_percent))+1 FROM public.epic_milestones WHERE epic_id=p_epic_id AND user_id=auth.uid()),0),false)
      RETURNING * INTO v_row;
  ELSE
    SELECT * INTO v_row FROM public.epic_milestones WHERE id=p_milestone_id AND epic_id=p_epic_id AND user_id=auth.uid() FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Milestone not found'; END IF;
  END IF;
  UPDATE public.epic_milestones SET helper_habit_ids=CASE WHEN p_details ? 'helper_habit_ids'
    THEN ARRAY(SELECT value::uuid FROM jsonb_array_elements_text(p_details->'helper_habit_ids')) ELSE helper_habit_ids END,
    practice_instruction=CASE WHEN p_details ? 'practice_instruction' THEN NULLIF(trim(p_details->>'practice_instruction'),'') ELSE practice_instruction END,
    title=trim(p_details->>'title'), description=NULLIF(trim(p_details->>'description'),''),
    target_date=NULLIF(p_details->>'target_date','')::date, done_when=NULLIF(trim(p_details->>'done_when'),''),
    target_value=v_target,current_value=v_current,unit=NULLIF(trim(p_details->>'unit'),''),linked_habit_ids=v_links,
    auto_complete=v_auto,measure_kind=v_kind,progress_weight=COALESCE((p_details->>'progress_weight')::numeric,1),
    completed_at=CASE WHEN v_row.completed_at IS NULL AND v_auto AND v_current>=v_target THEN now() ELSE v_row.completed_at END,updated_at=now()
    WHERE id=v_row.id AND user_id=auth.uid() RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;
-- Read the same ritual/date pairs as the milestone counter. Agenda rows supply
-- scheduled one-off sessions; they do not constitute evidence of a ritual check-in.
CREATE FUNCTION public.campaign_milestone_activity(p_epic uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
WITH mine AS (
 SELECT e.id,e.start_date FROM public.epics e WHERE e.id=p_epic
 AND EXISTS(SELECT FROM public.epic_milestones m WHERE m.user_id=auth.uid() AND m.epic_id=e.id)
), links AS (
 SELECT unnest(m.linked_habit_ids) AS id FROM public.epic_milestones m JOIN mine ON mine.id=m.epic_id WHERE m.user_id=auth.uid()
), entries AS (
 SELECT DISTINCT ON (c.habit_id,c.date) c.habit_id AS id,c.date AS day,'ritual' AS kind,true AS done,c.completed_at AS marked,h.title,NULL::integer AS minutes,NULL::time AS time
 FROM public.habit_completions c JOIN public.habits h ON h.id=c.habit_id CROSS JOIN mine
 WHERE c.user_id=auth.uid() AND c.habit_id IN (SELECT id FROM links) AND c.completed_at IS NOT NULL AND c.date>=mine.start_date::date
 ORDER BY c.habit_id,c.date,c.completed_at
), agenda AS (
 SELECT coalesce(t.habit_source_id,t.id) AS id,t.task_date AS day,
 CASE WHEN t.habit_source_id IS NULL THEN 'task' ELSE 'booking' END AS kind,t.completed AS done,t.completed_at AS marked,t.task_text AS title,t.estimated_duration AS minutes,t.scheduled_time AS time
 FROM public.daily_tasks t JOIN mine ON mine.id=t.epic_id WHERE t.user_id=auth.uid() AND t.task_date IS NOT NULL AND (t.completed OR t.excluded_from_planner_at IS NULL)
)
SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.day,a.id),'[]'::jsonb) FROM (SELECT * FROM entries UNION ALL SELECT * FROM agenda) a;
$$;

-- One additional Agenda occurrence. The reviewed UUID makes retries safe.
CREATE FUNCTION public.add_milestone_session(p_milestone uuid,p_source uuid,p_day date,p_time time,p_minutes integer,p_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE m public.epic_milestones; e public.epics; title text; ritual uuid; existing public.daily_tasks; habit public.habits;
BEGIN
 SELECT * INTO STRICT m FROM public.epic_milestones WHERE id=p_milestone AND user_id=auth.uid() FOR UPDATE;
 SELECT * INTO STRICT e FROM public.epics WHERE id=m.epic_id AND user_id=auth.uid();
 IF m.measure_kind='ritual_completions' AND p_source=ANY(m.linked_habit_ids) THEN
   SELECT h.* INTO STRICT habit FROM public.habits h JOIN public.epic_habits eh ON eh.habit_id=h.id
     WHERE eh.epic_id=m.epic_id AND h.id=p_source AND h.user_id=auth.uid() AND coalesce(h.is_active,true) AND (h.ritual_settings->>'paused') IS DISTINCT FROM 'true' FOR UPDATE OF h;
   title:=habit.title; ritual:=habit.id;
 ELSIF m.measure_kind='task_completions' AND p_source=ANY(m.linked_task_ids) THEN
   SELECT t.task_text INTO STRICT title FROM public.daily_tasks t WHERE t.id=p_source AND t.user_id=auth.uid() AND t.epic_id=e.id;
 ELSE RAISE EXCEPTION 'Choose an activity that counts toward this milestone.'; END IF;
 SELECT * INTO existing FROM public.daily_tasks WHERE id=p_id AND user_id=auth.uid();
 IF FOUND THEN
   IF existing.epic_id=e.id AND existing.task_date=p_day AND existing.scheduled_time=p_time AND existing.estimated_duration=p_minutes
      AND existing.habit_source_id IS NOT DISTINCT FROM ritual AND (ritual IS NOT NULL OR p_id=ANY(m.linked_task_ids))
      THEN RETURN p_id; END IF;
   RAISE EXCEPTION 'This session was already saved with different details.';
 END IF;
 IF e.status<>'active' OR m.completed_at IS NOT NULL OR m.target_date IS NULL OR p_day IS NULL OR p_time IS NULL OR p_minutes IS NULL
    OR p_minutes NOT BETWEEN 1 AND 1440 OR p_day NOT BETWEEN e.start_date AND m.target_date
    OR extract(epoch from p_time)/60+p_minutes>1440 THEN RAISE EXCEPTION 'Review the session date and duration.'; END IF;
 IF ritual IS NOT NULL AND (public.cosmiq_ritual_due_on(habit,p_day)
     OR EXISTS(SELECT FROM public.habit_completions hc WHERE hc.user_id=auth.uid() AND hc.habit_id=ritual AND hc.date=p_day)) THEN
   RAISE EXCEPTION 'This ritual already has a session on that day.';
 END IF;
 INSERT INTO public.daily_tasks(id,user_id,epic_id,habit_source_id,task_text,task_date,scheduled_time,estimated_duration,
   difficulty,xp_reward,completed,is_main_quest,ai_generated,source,flexibility,is_recurring,reminder_enabled)
 VALUES(p_id,auth.uid(),e.id,ritual,title,p_day,p_time,p_minutes,'medium',16,false,false,false,'manual','fixed',false,false);
 IF ritual IS NULL THEN UPDATE public.epic_milestones SET linked_task_ids=array_append(linked_task_ids,p_id) WHERE id=m.id; END IF;
 RETURN p_id;
END;
$$;
-- This pure evaluator only reads its supplied composite value, under the caller's privileges.
GRANT EXECUTE ON FUNCTION public.cosmiq_ritual_due_on(public.habits,date) TO authenticated;
REVOKE ALL ON FUNCTION public.campaign_milestone_activity(uuid),public.add_milestone_session(uuid,uuid,date,time,integer,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.campaign_milestone_activity(uuid),public.add_milestone_session(uuid,uuid,date,time,integer,uuid) TO authenticated;

NOTIFY pgrst,'reload schema';
COMMIT;
