BEGIN;
DO $$
DECLARE
  series uuid:=gen_random_uuid(); session uuid:=gen_random_uuid(); op uuid:=gen_random_uuid(); campaign uuid:=gen_random_uuid();
  goal uuid:=gen_random_uuid(); copy uuid; receipt jsonb; rev text; before jsonb; d date:=current_date+21;
BEGIN
  INSERT INTO public.daily_tasks(id,user_id,task_date,task_text,scheduled_time,estimated_duration,is_recurring,recurrence_pattern,xp_reward,
    reminder_enabled,reminder_minutes_before,reminder_offsets_minutes)
    VALUES(series,auth.uid(),d,'Reading series','20:00',30,true,'daily',16,true,10,ARRAY[10]);
  PERFORM public.cosmiq_materialize_quests(d+1,d+1);
  SELECT to_jsonb(t) INTO STRICT before FROM public.daily_tasks t WHERE parent_template_id=series AND task_date=d+1;
  IF public.companion_move_first(series,d,'20:00','20:30',30,'Reading series','UTC')<>'applied' THEN RAISE EXCEPTION 'First move failed'; END IF;
  PERFORM public.cosmiq_materialize_quests(d+1,d+2);
  IF before IS DISTINCT FROM (SELECT to_jsonb(t) FROM public.daily_tasks t WHERE parent_template_id=series AND task_date=d+1)
    OR NOT EXISTS(SELECT FROM public.daily_tasks WHERE parent_template_id=series AND task_date=d+2 AND scheduled_time='20:00'
      AND estimated_duration=30 AND reminder_offsets_minutes=ARRAY[10]) THEN RAISE EXCEPTION 'A future occurrence changed'; END IF;
  IF public.companion_move_first(series,d,'20:30','20:00',30,'Reading series','UTC')<>'applied' THEN RAISE EXCEPTION 'First undo failed'; END IF;
  IF NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=series AND scheduled_time='20:00' AND companion_series_schedule IS NULL)
    THEN RAISE EXCEPTION 'First exception leaked after undo'; END IF;

  INSERT INTO public.epics(id,user_id,title,status,start_date) VALUES(campaign,auth.uid(),'Reading practice','active',d-1);
  INSERT INTO public.daily_tasks(id,user_id,task_date,task_text,scheduled_time,estimated_duration,xp_reward,epic_id)
    VALUES(session,auth.uid(),d,'Reading','18:00',30,16,campaign);
  INSERT INTO public.epic_milestones(id,epic_id,user_id,title,milestone_percent,measure_kind,unit,target_value,current_value,linked_task_ids)
    VALUES(goal,campaign,auth.uid(),'Read for an hour',50,'manual','minutes',60,0,ARRAY[session]);
  receipt:=public.companion_second_session(op,'save',session,'Reading',d,'07:00',30,'UTC');
  copy:=(receipt->>'id')::uuid;
  IF NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=copy AND epic_id=campaign)
    OR NOT EXISTS(SELECT FROM public.epic_milestones WHERE id=goal AND copy=ANY(linked_task_ids) AND target_value=60 AND current_value=0)
    THEN RAISE EXCEPTION 'Practice attribution incorrect at creation'; END IF;
  PERFORM public.companion_second_session(op,'undo',session,'Reading',d,'07:00',30,'UTC');
  IF NOT EXISTS(SELECT FROM public.epic_milestones WHERE id=goal AND linked_task_ids=ARRAY[session] AND current_value=0 AND target_value=60)
    THEN RAISE EXCEPTION 'Practice undo changed the target or its original links'; END IF;

  op:=gen_random_uuid();
  receipt:=public.companion_second_session(op,'save',session,'Reading',d,'07:00',30,'UTC');
  copy:=(receipt->>'id')::uuid;
  INSERT INTO public.quest_session_checkins(user_id,task_id,session_day,asked_day,token) VALUES(auth.uid(),copy,d,d,op);
  PERFORM public.answer_quest_checkin(copy,d,'07:00',30,op,'partial',15);
  PERFORM public.answer_quest_checkin(copy,d,'07:00',30,op,'partial',15);
  IF NOT EXISTS(SELECT FROM public.epic_milestones WHERE id=goal AND current_value=15 AND target_value=60)
    OR NOT EXISTS(SELECT FROM public.daily_tasks t WHERE id=copy AND session_outcome='partial' AND completed IS NOT TRUE
      AND public.agenda_milestone_credit(t) @> jsonb_build_array(jsonb_build_object('id',goal,'basis','minutes','amount',15)))
    THEN RAISE EXCEPTION 'The practice card did not attribute its confirmed 15 minutes exactly once'; END IF;

  op:=gen_random_uuid();
  INSERT INTO public.daily_tasks(user_id,task_date,task_text,scheduled_time,estimated_duration,xp_reward)
    VALUES(auth.uid(),d,'Following booking','21:25',20,16);
  SELECT to_jsonb(t) INTO before FROM public.daily_tasks t WHERE id=session;
  rev:=public.companion_combined_edit(op,'inspect',session,d,'18:00',30,'21:00',20,10,'UTC','')->>'revision';
  receipt:=public.companion_combined_edit(op,'save',session,d,'18:00',30,'21:00',20,10,'UTC',rev);
  IF receipt->>'state'<>'saved' OR NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=session AND scheduled_time='21:00'
    AND estimated_duration=20 AND reminder_offsets_minutes=ARRAY[10]) THEN RAISE EXCEPTION 'Combined edit failed'; END IF;
  IF public.companion_combined_edit(op,'save',session,d,'18:00',30,'21:00',20,10,'UTC',rev)->>'state'<>'saved'
    THEN RAISE EXCEPTION 'Combined retry failed'; END IF;
  PERFORM public.companion_combined_edit(op,'undo',session,d,'18:00',30,'21:00',20,10,'UTC',rev);
  IF (SELECT to_jsonb(t)-'updated_at' FROM public.daily_tasks t WHERE id=session) IS DISTINCT FROM (before-'updated_at')
    THEN RAISE EXCEPTION 'Combined undo did not restore original fields'; END IF;
END $$;
ROLLBACK;
