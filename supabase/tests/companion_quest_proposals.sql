-- Run with an authenticated Cosmiq fixture. Roll back all test data.
BEGIN;
DO $$
DECLARE
  original uuid:=gen_random_uuid();
  op uuid:=gen_random_uuid();
  other_op uuid:=gen_random_uuid();
  day date:=current_date+35;
  saved jsonb;
  copy uuid;
  canceled uuid:=gen_random_uuid();
  original_before jsonb;
BEGIN
  INSERT INTO public.daily_tasks(id,user_id,task_text,task_date,scheduled_time,estimated_duration,xp_reward)
    VALUES(original,auth.uid(),'Reading',day,'20:00',30,16);
  SELECT to_jsonb(t) INTO original_before FROM public.daily_tasks t WHERE id=original;
  saved:=public.companion_second_session(op,'save',original,'Reading',day,'21:00',30,'America/Los_Angeles');
  copy:=(saved->>'id')::uuid;
  IF saved->>'state' IS DISTINCT FROM 'saved' OR copy IS NULL OR copy=original OR
     NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=copy AND scheduled_time='21:00' AND estimated_duration=30 AND parent_template_id IS NULL)
  THEN RAISE EXCEPTION 'Second session was not independently created'; END IF;
  IF saved<>public.companion_second_session(op,'save',original,'Reading',day,'21:00',30,'America/Los_Angeles')
    OR saved<>public.companion_second_session(op,'status',original,'Reading',day,'21:00',30,'America/Los_Angeles')
    OR (SELECT count(*) FROM public.daily_tasks WHERE user_id=auth.uid() AND task_text='Reading' AND task_date=day)<>2
  THEN RAISE EXCEPTION 'Retry changed the saved result'; END IF;
  BEGIN
    PERFORM public.companion_second_session(other_op,'save',original,'Reading',day,'21:29',30,'America/Los_Angeles');
    RAISE EXCEPTION 'Late overlap accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'That time is no longer available. Check the calendar again.' THEN RAISE; END IF; END;
  BEGIN
    PERFORM public.companion_second_session(op,'undo',original,'Reading',day,'22:00',30,'America/Los_Angeles');
    RAISE EXCEPTION 'Changed operation payload accepted';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'Proposal changed. Review it again.' THEN RAISE; END IF; END;
  saved:=public.companion_second_session(op,'undo',original,'Reading',day,'21:00',30,'America/Los_Angeles');
  IF saved->>'state' IS DISTINCT FROM 'undone'
    OR public.companion_second_session(op,'undo',original,'Reading',day,'21:00',30,'America/Los_Angeles')->>'state' <> 'undone'
    OR public.companion_second_session(op,'save',original,'Reading',day,'21:00',30,'America/Los_Angeles')->>'state' <> 'undone'
    OR EXISTS(SELECT FROM public.daily_tasks WHERE id=copy)
  THEN RAISE EXCEPTION 'Undo or replay failed'; END IF;
  PERFORM public.companion_second_session(canceled,'cancel',original,'Reading',day,'21:45',30,'America/Los_Angeles');
  IF public.companion_second_session(canceled,'save',original,'Reading',day,'21:45',30,'America/Los_Angeles')->>'state' IS DISTINCT FROM 'undone'
    THEN RAISE EXCEPTION 'Delayed save resurrected a canceled session'; END IF;
  saved:=public.companion_second_session(other_op,'save',original,'Reading',day,'21:00',30,'America/Los_Angeles');
  IF public.companion_second_session(other_op,'cancel',original,'Reading',day,'21:00',30,'America/Los_Angeles')->>'state'<>'saved'
    THEN RAISE EXCEPTION 'Cancel removed a committed quest'; END IF;
  copy:=(saved->>'id')::uuid;
  UPDATE public.daily_tasks SET scheduled_time='22:00' WHERE id=copy;
  BEGIN
    PERFORM public.companion_second_session(other_op,'undo',original,'Reading',day,'21:00',30,'America/Los_Angeles');
    RAISE EXCEPTION 'Deleted an edited session';
  EXCEPTION WHEN raise_exception THEN IF SQLERRM<>'The second session has changed. I left it in place.' THEN RAISE; END IF; END;
  IF public.companion_second_session(other_op,'status',original,'Reading',day,'21:00',30,'America/Los_Angeles')->>'state' IS DISTINCT FROM 'edited'
  THEN RAISE EXCEPTION 'Replayed stale time after another device edited the session'; END IF;
  IF NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=copy AND scheduled_time='22:00')
    OR (SELECT to_jsonb(t) FROM public.daily_tasks t WHERE id=original) IS DISTINCT FROM original_before
  THEN RAISE EXCEPTION 'Original or later edit changed'; END IF;
  DELETE FROM public.daily_tasks WHERE id=copy;
  IF public.companion_second_session(other_op,'save',original,'Reading',day,'21:00',30,'America/Los_Angeles')->>'state' IS DISTINCT FROM 'removed'
    OR EXISTS(SELECT FROM public.daily_tasks WHERE id=copy)
  THEN RAISE EXCEPTION 'Recreated or misreported an externally deleted session'; END IF;
  op:=gen_random_uuid();
  IF public.companion_second_session(op,'review',original,'Reading',day,'22:00',30,'America/Los_Angeles')->>'state'<>'reviewing'
    THEN RAISE EXCEPTION 'Missing review receipt'; END IF;
  INSERT INTO public.daily_tasks(id,user_id,companion_creation_operation,task_text,task_date,scheduled_time,estimated_duration,xp_reward)
    VALUES(op,auth.uid(),op,'Reading',day,'22:00',30,16);
  IF public.companion_second_session(op,'status',original,'Reading',day,'22:00',30,'America/Los_Angeles')->>'state'<>'saved'
    THEN RAISE EXCEPTION 'Review save lost its shared identity'; END IF;
  IF public.companion_second_session(op,'undo',original,'Reading',day,'22:00',30,'America/Los_Angeles')->>'state'<>'undone'
    THEN RAISE EXCEPTION 'Review undo failed'; END IF;
  IF EXISTS(SELECT FROM public.daily_tasks WHERE id=op) THEN RAISE EXCEPTION 'Review save and undo lost their shared identity'; END IF;
  op:=gen_random_uuid();
  INSERT INTO public.daily_tasks(id,user_id,companion_creation_operation,task_text,task_date,scheduled_time,estimated_duration,xp_reward)
    VALUES(op,auth.uid(),op,'Run',day,'16:00',20,16);
  UPDATE public.daily_tasks SET notes='Edited after creation' WHERE id=op;
  IF public.companion_undo_booking(op)<>'edited' OR NOT EXISTS(SELECT FROM public.daily_tasks WHERE id=op AND notes='Edited after creation')
    THEN RAISE EXCEPTION 'Undo discarded a later edit'; END IF;
  op:=gen_random_uuid();
  IF public.companion_reminder_change(op,original,'add',day,'20:00',10)<>'added'
    THEN RAISE EXCEPTION 'Reminder add failed'; END IF;
  IF public.companion_reminder_change(op,original,'undo',NULL,NULL,NULL)<>'undone' THEN RAISE EXCEPTION 'Reminder undo failed'; END IF;
  IF (SELECT to_jsonb(t)-'reminder_sent'-'reminder_sent_offsets_minutes' FROM public.daily_tasks t WHERE id=original)
       IS DISTINCT FROM (original_before-'reminder_sent'-'reminder_sent_offsets_minutes')
    THEN RAISE EXCEPTION 'Reminder undo failed to preserve original settings'; END IF;
END $$;
ROLLBACK;
