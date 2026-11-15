import { useState } from 'react';
import { AddQuestSheet, type AddQuestData } from '@/components/AddQuestSheet';
import { Button } from '@/components/ui/button';
import { useTaskMutations } from '@/hooks/useTaskMutations';
import { useQuestScheduleGuard } from '@/hooks/useQuestScheduleGuard';
import { useCalendarIntegrations } from '@/hooks/useCalendarIntegrations';
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';
export function QuestComposerButton({date=new Date(),onSaved,disabled=false}:{date?:Date;onSaved?:()=>void;disabled?:boolean}) {
 const [open,setOpen]=useState(false);
 const {addTask,isAdding}=useTaskMutations(format(date,'yyyy-MM-dd'));
 const {user}=useAuth();const calendars=useCalendarIntegrations();
 const guard=useQuestScheduleGuard({scopeKey:`${user?.id}:${format(date,'yyyy-MM-dd')}:quest-composer`,userId:user?.id||'',connections:calendars.connections,visibleCalendars:calendars.settings?.visible_calendars,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,cachedTasks:[],cachedEvents:[],excludedEventKeys:new Set<string>(),calendarsLoading:calendars.isLoading||calendars.hasLoadError});
 async function save(data:AddQuestData){
  if(data.taskDate&&data.scheduledTime){const checked=await guard.checkSchedule({id:'new-quest',task_text:data.text,task_date:data.taskDate,scheduled_time:data.scheduledTime,estimated_duration:data.estimatedDuration,recurrence_pattern:data.recurrencePattern,recurrence_days:data.recurrenceDays,recurrence_month_days:data.recurrenceMonthDays,recurrence_custom_period:data.recurrenceCustomPeriod});if(!checked)return false;data={...data,scheduledTime:checked.scheduled_time??data.scheduledTime};}
  await addTask({taskText:data.text,source:data.creationSource,imageUrl:data.imageUrl,taskDate:data.sendToInbox?null:data.taskDate,difficulty:data.difficulty,scheduledTime:data.sendToInbox?null:data.scheduledTime,estimatedDuration:data.estimatedDuration,recurrencePattern:data.recurrencePattern,recurrenceDays:data.recurrenceDays,recurrenceMonthDays:data.recurrenceMonthDays,recurrenceCustomPeriod:data.recurrenceCustomPeriod,reminderEnabled:data.reminderEnabled,reminderMinutesBefore:data.reminderMinutesBefore,reminderOffsetsMinutes:data.reminderOffsetsMinutes,category:data.category,notes:data.moreInformation,location:data.location,subtasks:data.subtasks,attachments:data.attachments,keepTimeFixed:data.keepTimeFixed});
  onSaved?.();return true;
 }
 return <><Button variant="outline" size="sm" disabled={disabled} onClick={()=>setOpen(true)}>Add quest</Button><AddQuestSheet open={open} onOpenChange={setOpen} selectedDate={date} onAdd={save} isAdding={isAdding}/>{guard.conflictDialog}</>;
}
export function RecurringQuestSetup({onDone}:{onDone:()=>void}) {
 const [saved,setSaved]=useState(0);
 return <section className="space-y-4"><h2 className="text-xl font-semibold">Start with what’s already planned</h2><p className="text-sm text-muted-foreground">Work, classes, and appointments are quests too. Add a quest, choose its time and duration, then set Repeat for the days you need. Keep its time fixed so the planner works around it. Each occurrence has its own check-off and XP.</p><p className="text-sm text-muted-foreground">Classes at 8–11, 2–4, and 5–6? Add three quests with their own times and repeating days. In Agenda, edit just one occurrence or the whole series.</p><QuestComposerButton onSaved={()=>setSaved(n=>n+1)}/>{saved>0&&<p role="status">{saved} {saved===1?"quest":"quests"} added. You can add another or continue.</p>}<Button variant="ghost" onClick={onDone}>Continue</Button></section>;
}
