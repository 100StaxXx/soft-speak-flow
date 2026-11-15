BEGIN;

ALTER TABLE public.epics ADD COLUMN manual_milestone_request text;
ALTER TABLE public.epic_milestones
  ADD COLUMN linked_task_ids uuid[] NOT NULL DEFAULT '{}',
  ADD COLUMN ritual_transition_request text,
  ADD COLUMN ritual_transition text CHECK (ritual_transition IN ('kept','applied')),
  DROP CONSTRAINT epic_milestones_measure_kind_check,
  ADD CHECK (measure_kind IN ('manual','ritual_completions','task_completions'));

-- Use the existing atomic task creation and map reviewed positions to real task IDs
-- inside the same transaction. Reordering or renaming a quest later keeps the link.
CREATE FUNCTION public.create_manual_campaign_with_milestones(p_plan jsonb)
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
    INSERT INTO public.epic_milestones(id,epic_id,user_id,title,done_when,target_date,linked_task_ids,measure_kind,
      target_value,unit,auto_complete,sort_order,milestone_percent,is_postcard_milestone)
    VALUES ((item->>'id')::uuid,campaign,owner_id,trim(item->>'title'),nullif(trim(item->>'done_when'),''),deadline,linked,
      CASE WHEN target IS NULL THEN 'manual' ELSE 'task_completions' END,target,CASE WHEN target IS NOT NULL THEN 'tasks' END,
      target IS NOT NULL,item_index,ceil((item_index+1)*100.0/jsonb_array_length(definitions))::integer,false);
    item_index := item_index+1;
  END LOOP;
  UPDATE public.epics SET manual_milestone_request=signature WHERE id=campaign AND user_id=owner_id;
  RETURN jsonb_set(result,'{epic}',(SELECT to_jsonb(e) FROM public.epics e WHERE e.id=campaign AND e.user_id=owner_id));
END;
$$;

CREATE FUNCTION public.refresh_manual_milestone_counts()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  milestone public.epic_milestones;
  total integer;
BEGIN
  FOR milestone IN SELECT m.* FROM public.epic_milestones m
    WHERE m.measure_kind='task_completions' AND COALESCE(NEW.id,OLD.id)=ANY(m.linked_task_ids)
    AND (m.epic_id=OLD.epic_id OR m.epic_id=NEW.epic_id)
    ORDER BY m.id FOR UPDATE
  LOOP
    SELECT count(*) INTO total FROM public.daily_tasks t WHERE t.epic_id=milestone.epic_id AND t.user_id=milestone.user_id
      AND t.completed AND t.id=ANY(milestone.linked_task_ids);
    UPDATE public.epic_milestones SET current_value=total,updated_at=now(),
      completed_at=CASE WHEN milestone.completed_at IS NULL AND milestone.auto_complete AND total>=milestone.target_value
        THEN now() ELSE milestone.completed_at END WHERE id=milestone.id AND current_value<>total;
  END LOOP;
  RETURN NULL;
END;
$$;
CREATE TRIGGER zz_refresh_manual_milestone_counts AFTER INSERT OR UPDATE OF completed,epic_id,user_id OR DELETE ON public.daily_tasks
FOR EACH ROW EXECUTE FUNCTION public.refresh_manual_milestone_counts();
CREATE INDEX epic_milestones_counted_task_campaign ON public.epic_milestones(epic_id) WHERE measure_kind='task_completions';

CREATE FUNCTION public.decide_campaign_ritual_transition(p_previous uuid,p_next uuid,p_habit uuid,p_notes text,p_original text,p_keep boolean)
RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE
  goal public.epic_milestones;
  predecessor uuid;
  first_open uuid;
  original text;
  signature text := md5(jsonb_build_array(p_previous,p_next,p_keep,CASE WHEN NOT p_keep THEN p_habit END,CASE WHEN NOT p_keep THEN trim(p_notes) END)::text);
  decision text := CASE WHEN p_keep THEN 'kept' ELSE 'applied' END;
BEGIN
  IF p_keep IS NULL THEN RAISE EXCEPTION 'Choose whether to apply the ritual change.'; END IF;
  SELECT m.* INTO STRICT goal FROM public.epic_milestones m
    JOIN public.epics e ON e.id=m.epic_id AND e.user_id=auth.uid() AND e.status='active' AND e.planning_mode IS DISTINCT FROM 'manual'
    WHERE m.id=p_next AND m.user_id=auth.uid() FOR UPDATE OF m;
  IF goal.ritual_transition IS NOT NULL THEN
    IF goal.ritual_transition_request=signature THEN RETURN; END IF;
    RAISE EXCEPTION 'A choice has already been saved for this milestone.';
  END IF;
  SELECT o.id,o.prior INTO first_open,predecessor FROM (
    SELECT m.id,m.completed_at,lag(m.id) OVER w AS prior,row_number() OVER w AS position
    FROM public.epic_milestones m WHERE m.epic_id=goal.epic_id AND m.user_id=auth.uid()
    WINDOW w AS (ORDER BY coalesce(m.sort_order,m.phase_order,m.milestone_percent),m.milestone_percent)
  ) o WHERE o.completed_at IS NULL ORDER BY o.position LIMIT 1;
  IF first_open IS DISTINCT FROM p_next OR predecessor IS NULL OR predecessor IS DISTINCT FROM p_previous OR goal.measure_kind <> 'manual' THEN
    RAISE EXCEPTION 'Your milestones changed. Reopen the campaign to see the next step.';
  END IF;
  IF NOT p_keep THEN
    SELECT coalesce(h.description,'') INTO original FROM public.habits h JOIN public.epic_habits eh ON eh.habit_id=h.id
      WHERE eh.epic_id=goal.epic_id AND h.user_id=auth.uid() AND h.id=p_habit AND h.id=ANY(goal.linked_habit_ids)
      AND (h.ritual_settings->>'paused') IS DISTINCT FROM 'true' FOR UPDATE OF h;
    IF NOT FOUND OR original IS DISTINCT FROM p_original THEN RAISE EXCEPTION 'The ritual changed. Reopen the preview to review its current notes.'; END IF;
    IF length(trim(coalesce(p_notes,''))) NOT BETWEEN 1 AND 4000 THEN RAISE EXCEPTION 'Enter practice notes up to 4000 characters.'; END IF;
    UPDATE public.habits SET description=trim(p_notes) WHERE id=p_habit AND user_id=auth.uid();
  END IF;
  UPDATE public.epic_milestones SET ritual_transition=decision,ritual_transition_request=signature WHERE id=p_next AND user_id=auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.refresh_manual_milestone_counts() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.create_manual_campaign_with_milestones(jsonb), public.decide_campaign_ritual_transition(uuid,uuid,uuid,text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_manual_campaign_with_milestones(jsonb), public.decide_campaign_ritual_transition(uuid,uuid,uuid,text,text,boolean) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;

