import {act,cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {AgendaConversation} from './AgendaConversation';
const m=vi.hoisted(()=>({prefs:[] as string[],rpc:vi.fn(),savePrefs:vi.fn(),invoke:vi.fn(),start:vi.fn(),cancel:vi.fn(),capture:{state:'idle',transcript:'',audioLevel:0},read:vi.fn(),add:vi.fn(),remove:vi.fn(),update:vi.fn(),single:vi.fn(),voice:{} as {onFinalResult?:(text:string)=>void;onNoSpeech?:()=>void}}));
vi.mock('@tanstack/react-query',async importOriginal=>({...await importOriginal<typeof import('@tanstack/react-query')>(),useQueryClient:()=>({invalidateQueries:vi.fn()})}));
vi.mock('@/utils/plannerSync',async importOriginal=>({...await importOriginal<typeof import('@/utils/plannerSync')>(),canSyncPlannerFromRemote:async()=>true,syncLocalDailyTasksFromRemote:vi.fn()}));
vi.mock('./usePlannerPreferences',()=>({usePlannerPreferences:()=>({preferences:{explicit_preferences:m.prefs},save:m.savePrefs})}));
vi.mock('@/hooks/useVoiceInput',()=>({useVoiceInput:(options:typeof m.voice)=>{m.voice=options;return {isSupported:true,startRecording:m.start,cancelRecording:m.cancel,...m.capture};}}));
vi.mock('@/hooks/useTaskMutations',()=>({useTaskMutations:()=>({updateTask:m.update,addTask:m.add,deleteTask:m.remove})}));
vi.mock('@/services/questScheduleAvailability',()=>({loadQuestScheduleAvailability:m.read}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{rpc:m.rpc,functions:{invoke:m.invoke},from:()=>{const query={select:()=>query,eq:()=>query,single:m.single,maybeSingle:m.single};return query;}}}));
const source={userId:'test',connections:[],timezone:'America/Los_Angeles',cachedTasks:[],cachedEvents:[],excludedEventKeys:new Set<string>()};
const date='2026-11-14';
const mount=()=>render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>({...source,calendarsLoading:false})} onClose={()=>{}} onPlan={vi.fn()}/>);
async function speak(text:string,reply:RegExp){
 const mic=screen.queryByRole('button',{name:'Talk back'});
 if (mic) fireEvent.click(mic);
 await act(async()=>m.voice.onFinalResult!(text));
 fireEvent.click(screen.getByRole('button',{name:/^Send (?:schedule )?message$/}));
 expect(await screen.findByText(reply)).toBeVisible();
}
beforeEach(()=>{localStorage.clear();sessionStorage.clear();m.prefs=[];vi.clearAllMocks();m.rpc.mockReset().mockImplementation(async(name,args)=>({data:name==='companion_reminder_change' ? (args.p_action==='undo' ? 'undone' : 'added') : name==='companion_second_session' && args.p_action==='review' ? {state:'reviewing'} : []}));m.capture={state:'idle',transcript:'',audioLevel:0};});
it('starts listening on entry, executes finalized speech and undoes only the move',async()=>{
 const task={id:'r',task_text:'Reading',task_date:date,scheduled_time:'20:15',estimated_duration:30,completed:false,reminder_enabled:false,reminder_offsets_minutes:[] as number[]};
 m.read.mockImplementation(async()=>({tasks:[{...task}],events:[],incomplete:false}));
 m.single.mockImplementation(async()=>({data:{...task},error:null}));
 m.update.mockImplementation(async({updates})=>{Object.assign(task,updates);return {queued:false};});
 mount();await waitFor(()=>expect(m.start).toHaveBeenCalledOnce());
 await speak('Does eight work for Reading?',/Reading fits from 8:00 PM to 8:30 PM/);
 expect(m.update).not.toHaveBeenCalled();
 await speak('Move it to nine',/Moved Reading to 9:00 PM to 9:30 PM/);
 m.rpc.mockImplementation(async(name,args)=>{
   expect(name).toBe('companion_reminder_change');Object.assign(task,{reminder_enabled:true,reminder_offsets_minutes:[args.p_minutes]});
   return {data:'added'};
 });
 await speak('Add a reminder ten minutes before',/Reminder set for 8:50 PM/);
 await speak('Undo the move',/Reading is back at 8:15 PM to 8:45 PM/);
 expect(task).toMatchObject({scheduled_time:'20:15',reminder_enabled:true,reminder_offsets_minutes:[10]});
 expect(m.update.mock.calls.map(([v])=>v.taskId)).toEqual(['r','r']);
});
it('rechecks conflicts on the move and refuses to act on incomplete calendar data',async()=>{
 const task={id:'r',task_text:'Reading',task_date:date,scheduled_time:'20:15',estimated_duration:30};
 m.read.mockResolvedValueOnce({tasks:[task],events:[],incomplete:false})
 .mockResolvedValueOnce({tasks:[task,{...task,id:'b',task_text:'New booking',scheduled_time:'21:15'}],events:[],incomplete:false})
 .mockResolvedValueOnce({tasks:[task],events:[],incomplete:true,issues:['apple-access']});
 mount();await speak('Does eight work for Reading?',/Reading fits from/);
 await speak('Move it to nine',/overlaps New booking/);
 await speak('Move it to nine',/permission to read events/);
 expect(m.update).not.toHaveBeenCalled();
});

it('keeps the microphone idle when Chat opens',async()=>{
 render(<AgendaConversation companion={{companionLabel:"Ember"} as NonNullable<Parameters<typeof AgendaConversation>[0]["companion"]>} mode="chat" date={date} options={source} refreshSources={async()=>({...source,calendarsLoading:false})} onClose={()=>{}} onPlan={vi.fn()}/>);
 await act(async()=>{await new Promise(r=>setTimeout(r,10));});
 expect(screen.getByRole('textbox',{name:'Schedule message'})).toBeVisible();
 expect(screen.getByRole('heading',{name:'Ember says'})).toBeVisible();
 expect(m.start).not.toHaveBeenCalled();
});

afterEach(() => vi.unstubAllGlobals());

it('keeps a corrected reply silent in the bubble and expands the existing conversation on tap', async () => {
 const synthesizer = { speak: vi.fn(), cancel: vi.fn() };
 vi.stubGlobal('speechSynthesis', synthesizer);
 vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(public text: string) {} });
 m.read.mockResolvedValue({ tasks: [{id:'r', task_text:'Reading', task_date:date, scheduled_time:'20:00', estimated_duration:30}], events:[], incomplete:false });
 m.capture={state:'listening',transcript:'Does nine work',audioLevel:.7};
 const view = mount();
 expect(screen.getByRole('button',{name:'Edit live transcript'})).toHaveTextContent('Does nine work');
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(screen.queryByRole('textbox')).toBeNull();
 m.capture={state:'idle',transcript:'',audioLevel:0};
 await act(async () => m.voice.onFinalResult!('Does nine work for Reading?'));
 const draft=screen.getByRole('textbox',{name:'Edit your message'});
 expect(draft).toHaveValue('Does nine work for Reading?');
 expect(m.read).not.toHaveBeenCalled();
 expect(synthesizer.speak).not.toHaveBeenCalled();
 fireEvent.change(draft,{target:{value:'Does 8 work for Reading?'}});
 fireEvent.click(screen.getByRole('button',{name:'Send message'}));
 const bubble=await screen.findByRole('button',{name:/Open chat:.*Reading is already set/});
 expect(screen.getByRole('button',{name:'Talk back'})).toBeVisible();
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(synthesizer.speak).not.toHaveBeenCalled();
 fireEvent.click(bubble);
 expect(screen.getByText('Does 8 work for Reading?')).toBeVisible();
 expect(screen.getByRole('textbox',{name:'Schedule message'})).toBeVisible();
 expect(synthesizer.speak).not.toHaveBeenCalled();
 view.unmount();
 expect(m.update).not.toHaveBeenCalled();
});

it('returns to Agenda after a silent first turn without opening the chat', async () => {
 const close = vi.fn();
 render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onClose={close} onPlan={vi.fn()}/>);
 await act(async () => m.voice.onNoSpeech!());
 expect(close).toHaveBeenCalledOnce();
 expect(screen.queryByRole('dialog')).toBeNull();
 expect(m.read).not.toHaveBeenCalled();
});

it('checks Reading at its scheduled time when dictation drops the time', async () => {
 m.read.mockResolvedValue({tasks:[{id:'r', task_text:'Reading', task_date:date, scheduled_time:'20:15', estimated_duration:30}],events:[],incomplete:false});
 mount();
 await speak('Does it work for reading?', /Reading is already set for 8:15 PM to 8:45 PM/);
 expect(m.update).not.toHaveBeenCalled();
});

it('lets someone tap a partial transcript, correct it, and discard it without submitting', () => {
 m.capture={state:'listening',transcript:'Move Reading to five',audioLevel:.5};
 m.cancel.mockImplementation(()=>{m.capture={state:'idle',transcript:'',audioLevel:0};});
 const close=vi.fn();
 render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onClose={close} onPlan={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Edit live transcript'}));
 const draft=screen.getByRole('textbox',{name:'Edit your message'});
 expect(draft).toHaveValue('Move Reading to five');
 fireEvent.change(draft,{target:{value:'Move Reading to nine'}});
 fireEvent.click(screen.getByRole('button',{name:'Cancel Talk'}));
 expect(close).toHaveBeenCalledOnce();
 expect(m.read).not.toHaveBeenCalled();
 expect(m.update).not.toHaveBeenCalled();
});

it('reads a bubble aloud only when the user opted in and stops before Talk back', async () => {
 localStorage.setItem('cosmiq-agenda-read-aloud:test','true');
 const synth={speak:vi.fn(),cancel:vi.fn()};
 vi.stubGlobal('speechSynthesis',synth);
 vi.stubGlobal('SpeechSynthesisUtterance',class {constructor(public text:string) {}});
 m.read.mockResolvedValue({tasks:[{id:'r',task_text:'Reading',task_date:date,scheduled_time:'20:00',estimated_duration:30}],events:[],incomplete:false});
 mount();
 await speak('Does 8 work for Reading?',/Want to try another time/);
 await waitFor(()=>expect(synth.speak).toHaveBeenCalledTimes(1));
 fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
 expect(synth.cancel).toHaveBeenCalledTimes(1);
 expect(m.start).toHaveBeenCalledTimes(2);
 expect(screen.queryByRole('dialog')).toBeNull();
});

it('offers to book the checked time and checks again before accepting a spoken yes',async()=>{
 const reading={id:'r',task_text:'Reading',task_date:date,scheduled_time:'20:15',estimated_duration:30};
 m.read.mockResolvedValueOnce({tasks:[reading],events:[],incomplete:false})
 .mockResolvedValueOnce({tasks:[reading,{...reading,id:'busy',task_text:'Late booking',scheduled_time:'20:25'}],events:[],incomplete:false});
 mount();
 await speak('Does eight work for Reading?',/Want me to schedule it then/);
 expect(m.update).not.toHaveBeenCalled();
 await speak('Yes, please.',/overlaps Late booking/);
 expect(m.read).toHaveBeenCalledTimes(2);
 expect(m.update).not.toHaveBeenCalled();
 expect(screen.queryByRole('dialog')).toBeNull();
});
it('books an accepted suggestion against the same Reading quest without opening chat',async()=>{
 const reading={id:'r',task_text:'Reading',task_date:date,scheduled_time:'20:15',estimated_duration:30};
 m.read.mockResolvedValue({tasks:[reading],events:[],incomplete:false});
 m.update.mockResolvedValue({queued:false});
 mount();
 await speak('Does 8 work for Reading?',/Want me to schedule it then/);
 await speak('Schedule it',/Moved Reading to 8:00 PM to 8:30 PM/);
 expect(m.update).toHaveBeenCalledWith(expect.objectContaining({taskId:'r',updates:{scheduled_time:'20:00'},expectedOccurrence:expect.objectContaining({parentId:null})}));
 expect(m.read).toHaveBeenCalledTimes(2);
 expect(screen.queryByRole('dialog')).toBeNull();
});

it('checks the real local tomorrow for a run, even with an older Agenda date selected', async () => {
 vi.useFakeTimers({toFake:['Date']});
 vi.setSystemTime(new Date('2026-11-14T07:34:00Z')); // Still Friday night in Los Angeles.
 try {
   const booking={id:'busy',task_date:'2026-11-14',task_text:'Appointment',scheduled_time:'08:00',estimated_duration:45};
   m.read.mockResolvedValue({tasks:[booking],events:[],incomplete:false});
   const review=vi.fn();
   render(<AgendaConversation mode="talk" date="2026-11-10" options={source} refreshSources={async()=>source} onClose={vi.fn()} onPlan={vi.fn()} onReviewOpenTime={review}/>);
   await speak('Do I have some time tomorrow for some running?',/Sat, Nov 14 is open from 8:45 AM to 9:15 AM. That gives you 30 minutes for running/);
   expect(m.read.mock.calls[0][0].task_date).toBe('2026-11-14');
   fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
   await act(async()=>m.voice.onFinalResult!('yes'));
   fireEvent.click(screen.getByRole('button',{name:'Send message'}));
   await waitFor(()=>expect(review).toHaveBeenCalledWith({activity:'running',date:'2026-11-14',duration:30,time:'08:45'}));
   expect(m.read).toHaveBeenCalledTimes(2);
   expect(m.update).not.toHaveBeenCalled();
 } finally {vi.useRealTimers();}
});

it('carries the run and its day through a shorter session, a different period and a late booking',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T07:34Z'));
 try {
   const task={id:'evening',task_text:'Shift',task_date:'2026-11-14',scheduled_time:'17:20',estimated_duration:280};
   const read={tasks:[task],events:[],incomplete:false};
   m.read.mockResolvedValue(read);
   mount();
   await speak('Could I squeeze in a run tomorrow evening?',/Would a shorter session work/);
   await speak('What if I only have twenty minutes?',/5:00 PM to 5:20 PM/);
   await speak('How about the morning?',/8:00 AM to 8:20 AM/);
   m.read.mockResolvedValue({...read,tasks:[task,{...task,id:'new',scheduled_time:'08:19',estimated_duration:26}]});
   await speak('Yes',/That time filled up.*8:45 AM to 9:05 AM/);
   await speak('Not yet',/leave it there/);
   await speak('yes',/Which time and quest/);
   expect(m.read).toHaveBeenCalledTimes(4);
   expect(m.update).not.toHaveBeenCalled();
 } finally {vi.useRealTimers();}
});

it('explains a calendar access failure when confirming a run and does not open a draft',async()=>{
 m.read.mockResolvedValueOnce({tasks:[],events:[],incomplete:false})
   .mockResolvedValueOnce({tasks:[],events:[],incomplete:true,issues:['apple-access']});
 const review=vi.fn();
 render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onClose={vi.fn()} onPlan={vi.fn()} onReviewOpenTime={review}/>);
 await speak('Could I squeeze in a run tomorrow?',/Want to review it/);
 await speak('yes',/Full Access/);
 expect(review).not.toHaveBeenCalled();
 expect(m.update).not.toHaveBeenCalled();
});

it('checks a tentative move, respects a stop, and does not revive a cancelled offer', async()=>{
 const task={id:'r',task_text:'Reading',task_date:date,scheduled_time:'21:00',estimated_duration:30};
 m.read.mockResolvedValue({tasks:[task],events:[],incomplete:false});
 mount();
 await speak('Move Reading to 8?',/Reading fits from 8:00 PM to 8:30 PM/);
 await speak('Don’t move Reading yet',/leave it there/);
 await speak('yes',/Which time and quest/);
 expect(m.update).not.toHaveBeenCalled();
});

it('asks which Reading before moving just the evening session', async()=>{
 const task={id:'early',task_text:'Reading',task_date:date,scheduled_time:'07:00',estimated_duration:30};
 m.read.mockResolvedValue({tasks:[task,{...task,id:'late',scheduled_time:'21:00'}],events:[],incomplete:false});
 mount();
 await speak('Move Reading to 8 PM',/Which quest do you mean/);
 expect(m.update).not.toHaveBeenCalled();
 m.update.mockResolvedValue({queued:false});
 await speak('The evening one',/Moved Reading to 8:00 PM to 8:30 PM/);
 expect(m.update).toHaveBeenCalledOnce();
 expect(m.update).toHaveBeenCalledWith(expect.objectContaining({taskId:'late',updates:{scheduled_time:'20:00'},expectedOccurrence:expect.objectContaining({parentId:null})}));
});

it('keeps the proposed Reading session when the speaker changes noon to two, and checks the whole session again on yes',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try {
   const day='2026-11-15';
   const task={id:'meal',task_text:'Meal Prep',task_date:day,scheduled_time:'10:00',estimated_duration:30};
   const free={tasks:[task],events:[],incomplete:false};
   m.read.mockResolvedValue(free);
   const review=vi.fn();
   render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()} onReviewOpenTime={review}/>);
   await speak('Can I fit 30 minutes of Reading tomorrow afternoon?',/12:00 PM to 12:30 PM/);
   await speak("Let’s schedule it for 2 o'clock",/Sun, Nov 15 is open from 2:00 PM to 2:30 PM.*30 minutes for reading/);
   m.read.mockResolvedValue({...free,tasks:[task,{...task,id:'event',scheduled_time:'14:29',estimated_duration:16}]});
   await speak('I said I want to schedule it for two o’clock',/2:00 PM doesn’t fit.*2:45 PM to 3:15 PM/);
   expect(review).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
   await act(async()=>m.voice.onFinalResult!('Yes'));
   fireEvent.click(screen.getByRole('button',{name:'Send message'}));
   await waitFor(()=>expect(review).toHaveBeenCalledWith(expect.objectContaining({activity:'reading',date:day,time:'14:45',duration:30})));
   expect(m.read.mock.calls.map(([draft])=>draft.task_date)).toEqual([day,day,day,day]);
   expect(m.update).not.toHaveBeenCalled();
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('keeps the requested clock through a missing activity clarification without offering unrelated quests',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   m.read.mockResolvedValue({tasks:[],events:[],incomplete:false});
   mount();
   await speak("Let's schedule it for 2 o'clock",/What would you like to schedule at 2/);
   await speak('The reading we were just talking about',/Sat, Nov 14 is open from 2:00 PM to 2:30 PM.*30 minutes for reading/);
   expect(m.read).toHaveBeenCalledTimes(1);
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('checks the exact time in a quick add and discloses a shifted start',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T07:34Z'));
 try {
   const busy={id:'busy',task_text:'Class',task_date:'2026-11-14',scheduled_time:'20:29',estimated_duration:16};
   m.read.mockResolvedValue({tasks:[busy],events:[],incomplete:false});
   mount();
   await speak('Reading tmrw 8pm 30m',/8:00 PM doesn’t fit.*8:45 PM to 9:15 PM/);
   expect(m.update).not.toHaveBeenCalled();
 } finally {vi.useRealTimers();}
});

it.each([
 ["Remind me to read when I get home", /Location reminders aren’t available/],
 ["Schedule yoga every other Friday", /review that repeat schedule/],
 ["Could I fit in a run tomorrow unless the kids need picking up?", /What time window should I check/],
])('handles a request whose constraint needs a different flow: %s',async(message,reply)=>{
 mount();await speak(String(message),reply as RegExp);
 expect(m.update).not.toHaveBeenCalled();
 expect(m.read).not.toHaveBeenCalled();
});

describe('checking a run after school pickup',()=>{
 const day='2026-11-14';
 const question='Can I fit a 30 minute run after school pickup tomorrow?';
 const pickup={id:'pickup',provider:'apple',taskDate:day,title:'School pick-up',startDate:day+'T15:00:00-08:00',endDate:day+'T15:20:00-08:00',isAllDay:false};
 const lesson={id:'lesson',task_text:'Piano',task_date:day,scheduled_time:'15:49',estimated_duration:30};
 const schedule={tasks:[lesson],events:[pickup],incomplete:false};
 beforeEach(()=>{vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T07:30Z'));});
 afterEach(()=>vi.useRealTimers());

 it('rejects a 29-minute gap and offers the exact next opening, including a changed pickup on confirmation',async()=>{
   m.read.mockResolvedValueOnce(schedule).mockResolvedValueOnce({...schedule,events:[{...pickup,endDate:day+'T16:25:00-08:00'}]});
   mount();
   await speak(question,/School pick-up ends at 3:20 PM. Piano starts at 3:49 PM.*4:19 PM to 4:49 PM/);
   await speak('yes',/School pick-up ends at 4:25 PM.*4:25 PM to 4:55 PM/);
   expect(m.read).toHaveBeenCalledTimes(2);
   expect(m.update).not.toHaveBeenCalled();
 });
 it('understands finish by two after an appointment that ends before noon',async()=>{
   m.read.mockResolvedValue({events:[{...pickup,title:'Appointment',startDate:day+'T11:15:00-08:00',endDate:day+'T11:45:00-08:00'}],tasks:[],incomplete:false});
   mount();await speak('Can I fit a 30 minute run after appointment tomorrow and finish by two?',/11:45 AM to 12:15 PM/);
   expect(m.add).not.toHaveBeenCalled();
 });
 it('accepts an exact 30-minute gap before the next booking',async()=>{
   m.read.mockResolvedValue({...schedule,tasks:[{...lesson,scheduled_time:'15:50'}]});
   mount();await speak(question,/Piano starts at 3:50 PM.*3:20 PM to 3:50 PM/);
 });
 it('keeps the finish-by time and travel when shortening a run after the chosen pickup',async()=>{
   const later={...pickup,id:'late',title:'School Pickup at Bus Stop',startDate:day+'T16:45:00-08:00',endDate:day+'T17:25:00-08:00'};
   m.read.mockResolvedValue({...schedule,events:[pickup,later]});
   mount();
   await speak('Can I fit a 30 minute run after school pickup tomorrow if I have 15 minutes to get home and finish by six?',/Which one/);
   await speak('The later one',/couldn’t fit 30 minutes.*before 6:00 PM/);
   await speak('20 minutes instead',/15 minutes to get home.*5:40 PM to 6:00 PM/);
   expect(m.add).not.toHaveBeenCalled();
 });
 it('asks which pickup and resolves “the later one” on a fresh calendar read',async()=>{
   const second={...pickup,id:'bus',title:'School Pickup at Bus Stop',startDate:day+'T16:00:00-08:00',endDate:day+'T16:20:00-08:00'};
   m.read.mockResolvedValue({...schedule,events:[pickup,second]});
   mount();await speak(question,/Which one.*3:00 PM.*4:00 PM/);
   await speak('Yes',/Which one/);
   await speak('The later one',/Bus Stop ends at 4:20 PM.*4:20 PM to 4:50 PM/);
   m.read.mockResolvedValue(schedule);
   await speak('Yes',/booking you chose has changed/);
   expect(m.update).not.toHaveBeenCalled();
 });
 it('asks again if a second pickup appears before the run is accepted',async()=>{
   m.read.mockResolvedValueOnce(schedule).mockResolvedValueOnce({...schedule,events:[pickup,{...pickup,id:'new',startDate:day+'T16:00:00-08:00',endDate:day+'T16:15:00-08:00'}]});
   mount();await speak(question,/4:19 PM to 4:49 PM/);
   await speak('yes',/Which one.*3:00 PM.*4:00 PM/);
   expect(m.update).not.toHaveBeenCalled();
 });
 it('keeps the chosen pickup and commute through interruption, confirmation, retry and undo', async()=>{
   const later={...pickup,id:'later',startDate:day+'T16:00:00-08:00',endDate:day+'T16:20:00-08:00'};
   m.read.mockResolvedValue({...schedule,events:[pickup,later]});
   m.add.mockResolvedValue({id:'run-id',queued:false});
   m.rpc.mockResolvedValue({data:'removed'});
   let view=mount();
   await speak(question,/Which one/);
   await speak('The later pick up.',/4:20 PM to 4:50 PM/);
   await speak('Give me 15 minutes to get home',/4:35 PM to 5:05 PM/);
   view.unmount();view=mount();
   await speak('Change the run to 20 minutes',/4:35 PM to 4:55 PM/);
   expect(m.add).not.toHaveBeenCalled();
   await speak('Confirm it',/Scheduled Run from 4:35 PM to 4:55 PM/);
   await speak('yes',/already scheduled/);
   expect(m.add).toHaveBeenCalledTimes(1);
   expect(m.add).toHaveBeenCalledWith(expect.objectContaining({taskText:'Run',taskDate:day,estimatedDuration:20,scheduledTime:'16:35'}));
   m.single.mockResolvedValue({data:{id:'run-id',task_text:'Run',task_date:day,scheduled_time:'16:35:00',estimated_duration:20,completed:false}});
   await speak('Undo that',/removed the 20-minute run/);
   expect(m.rpc).toHaveBeenCalledWith('companion_undo_booking',{p_id:'run-id'});
   expect(screen.queryByRole('dialog')).toBeNull();
 });

 it('finds uninterrupted travel time when the calendar changes during a proposed commute',async()=>{
   m.read.mockResolvedValueOnce({tasks:[],events:[pickup],incomplete:false}).mockResolvedValueOnce({tasks:[],events:[pickup],incomplete:false});
   mount();await speak(question,/3:20 PM to 3:50 PM/);
   await speak('Give me fifteen minutes to get home',/3:35 PM to 4:05 PM/);
   const call={...lesson,scheduled_time:'15:25',estimated_duration:10};
   m.read.mockResolvedValue({tasks:[call],events:[pickup],incomplete:false});
   act(()=>document.dispatchEvent(new Event('visibilitychange')));
   expect(await screen.findByText(/Your calendar changed.*3:50 PM to 4:20 PM/)).toBeVisible();
   await speak('Actually, just a 20-minute run',/3:50 PM to 4:10 PM/);
   expect(m.add).not.toHaveBeenCalled();
 });

 it('asks before remembering travel and keeps a different buffer local to this run',async()=>{
   const rule='Always leave me 15 minutes to get home after school pickup';
   m.read.mockResolvedValue({tasks:[],events:[pickup],incomplete:false});
   m.savePrefs.mockImplementation(async p=>{m.prefs=p.explicit_preferences;});
   mount();
   await speak(rule,/Remember.*future plans/);
   expect(m.savePrefs).not.toHaveBeenCalled();
   await speak('yes',/Remembered/);
   await speak(question,/3:35 PM to 4:05 PM/);
   await speak('Give me 20 minutes to get home',/3:40 PM to 4:10 PM/);
   expect(m.savePrefs).toHaveBeenCalledTimes(1);
   expect(m.prefs).toEqual([rule]);
 });

 it('warns once when pickup moves after confirmation, without moving or recreating the saved run',async()=>{
   m.read.mockResolvedValue({tasks:[],events:[pickup],incomplete:false});
   m.add.mockResolvedValue({id:'saved',queued:false});
   mount();await speak(question,/3:20 PM to 3:50 PM/);
   await speak('Give me 15 minutes to get home',/3:35 PM to 4:05 PM/);
   await speak('yes',/Scheduled Run/);
   const saved={id:'saved',task_text:'Run',task_date:day,scheduled_time:'15:35',estimated_duration:30};
   m.read.mockResolvedValue({tasks:[saved],events:[{...pickup,endDate:day+'T15:30:00-08:00'}],incomplete:false});
   act(()=>document.dispatchEvent(new Event('visibilitychange')));
   expect(await screen.findByText(/calendar changed.*3:45 PM to 4:15 PM.*still at 3:35 PM/)).toBeVisible();
   expect(m.update).not.toHaveBeenCalled();expect(m.add).toHaveBeenCalledTimes(1);
 });
 it('does not use a neighboring day or an all-day pickup as a timed booking',async()=>{
   m.read.mockResolvedValue({...schedule,events:[{...pickup,id:'all',isAllDay:true},{...pickup,startDate:'2026-11-15T15:00:00-08:00',endDate:'2026-11-15T15:30:00-08:00'}]});
   mount();await speak(question,/couldn’t find a timed booking for school pickup/);
 });
 it('explains missing calendar access before offering a run',async()=>{
   m.read.mockResolvedValue({...schedule,incomplete:true,issues:['apple-access']});
   mount();await speak(question,/Full Access/);
 });
 it('ignores a linked mirror when disambiguating pickup and uses an overlapping next booking',async()=>{
   const task={id:'q',task_text:'School pickup',task_date:day,scheduled_time:'15:00',estimated_duration:20};
   m.read.mockResolvedValue({...schedule,tasks:[task,{...lesson,scheduled_time:'15:15'}]});
   render(<AgendaConversation mode="talk" date={day} options={{...source,linkedEvents:[{taskId:'q',eventKey:'apple:::pickup'}]}} refreshSources={async()=>source} onClose={vi.fn()} onPlan={vi.fn()}/>);
   await speak(question,/Piano is already underway until 3:45 PM.*3:45 PM to 4:15 PM/);
 });
 it('keeps the selected pickup when the user shortens a run on a full evening',async()=>{
   m.read.mockResolvedValue({...schedule,tasks:[{...lesson,estimated_duration:420}]});
   mount();await speak(question,/couldn’t fit 30 free minutes|couldn’t fit 30 minutes/);
   await speak('What if I only have 20 minutes?',/3:20 PM to 3:40 PM/);
 });
});

it('carries a disrupted-day preview, corrections and the actual date into review without writing',async()=>{
 const onPlan=vi.fn();
 const plan={phase:'details',reply:'Which pickup sets your deadline?',choices:[],quests:[],engagements:[]};
 m.read.mockResolvedValue({tasks:[],events:[],incomplete:false});
 m.invoke.mockResolvedValueOnce({data:plan}).mockResolvedValueOnce({data:{...plan,phase:'review',quests:[{id:'draft',task_id:null,title:'Reading',time:'14:30',duration:20}]}});
 render(<AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onClose={vi.fn()} onPlan={onPlan}/>);
 await speak('I lost an hour. What can I still do before pickup on November 15, 2026?',/Which pickup sets your deadline/);
 await speak('The later one. Just twenty minutes for Reading.',/Reading at 2:30 PM for 20 minutes/);
 expect(m.invoke.mock.calls[1][1].body).toMatchObject({date:'2026-11-15',draft:plan,history:[{role:'user',content:expect.stringContaining('lost an hour')},{role:'assistant',content:plan.reply}]});
 fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
 await act(async()=>m.voice.onFinalResult!('Review the plan'));
 fireEvent.click(screen.getByRole('button',{name:'Send message'}));
 expect(onPlan).toHaveBeenCalledWith('Review the plan', expect.objectContaining({date:'2026-11-15',plan:expect.objectContaining({phase:'review'})}));
 expect(m.add).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
});

it('replaces the original launcher greeting with speech and keeps the full text in the editable bubble',async()=>{
 const {FREE_TALK_GREETINGS}=await import('@/shared/journeysCompanionLauncherTemplates');
 m.capture={state:'listening',transcript:'',audioLevel:0};
 const app=()=> <AgendaConversation mode="talk" date={date} options={source} refreshSources={async()=>source} onClose={vi.fn()} onPlan={vi.fn()}/>;
 const view=render(app());
 const greeting=view.container.querySelector('.companion-listening-greeting')!.textContent!;
 expect(FREE_TALK_GREETINGS).toContain(greeting);
 expect(screen.getByText(greeting)).toBeVisible();
 const words='I have two school pickups tomorrow. Can I fit a run after the later pickup and give myself fifteen minutes to get home?';
 const wave=screen.getByRole('button',{name:'Finish speaking'}).querySelector('.companion-mini-wave .voice-input-wave');
 expect(wave).toBeInTheDocument();
 m.capture.audioLevel=0.8;
 m.capture.transcript=words;
 view.rerender(app());
 expect(parseFloat((wave!.children[10] as HTMLElement).style.height)).toBeGreaterThan(3);
 expect(screen.queryByText(greeting)).toBeNull();
 expect(screen.getByRole('button',{name:'Edit live transcript'})).toHaveTextContent(words);
 m.capture={state:'idle',transcript:'',audioLevel:0};
 await act(async()=>m.voice.onFinalResult!(words));
 const field=screen.getByRole('textbox',{name:'Edit your message'});
 expect(field).toHaveValue(words);
 expect(field.parentElement?.querySelector('[aria-hidden=true]')).toHaveTextContent(words);
 fireEvent.change(field,{target:{value:words+' With time to shower.'}});
 expect(field.parentElement?.querySelector('[aria-hidden=true]')).toHaveTextContent('With time to shower.');
 expect(screen.queryByRole('dialog')).toBeNull();
});

it('reads the device-local day for an indirect schedule question, follows tomorrow and returns to ordinary conversation',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T17:00Z'));
 try {
   const actualDay='2026-11-14';
   const task=(id:string,name:string,time:string,duration:number)=>({id,task_date:actualDay,task_text:name,scheduled_time:time,estimated_duration:duration});
   m.read.mockResolvedValueOnce({tasks:[task('1','Music','12:00',30),task('2','Lunch','12:35',40)],events:[],incomplete:false})
     .mockResolvedValueOnce({tasks:[],events:[],incomplete:false})
     .mockResolvedValueOnce({tasks:[],events:[],incomplete:true});
   m.invoke.mockResolvedValue({data:{reply:'I’m here. What happened?'}});
   render(<AgendaConversation mode="talk" companion={{companionId:'test'} as never} date="2026-11-10" options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
   await speak('Hows y day looking?',/2 bookings.*Music at 12:00 PM.*only 5 minutes between Music and Lunch/);
   await speak('What about tomorrow?',/Sun, Nov 15 looks clear/);
   await speak('What’s next?',/could not be checked/);
   expect(m.read.mock.calls.map(c=>c[0].task_date)).toEqual([actualDay,'2026-11-15','2026-11-15']);
   await speak('Honestly I just want to talk about my day',/I’m here. What happened/);
   expect(m.invoke.mock.calls.at(-1)?.[0]).toBe('companion-chat');
   expect(m.read).toHaveBeenCalledTimes(3);
   expect(m.add).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('keeps a reflection conversational and checks a proposed session against the live calendar on yes', async () => {
 vi.useFakeTimers({toFake:['Date']});
 vi.setSystemTime(new Date('2026-11-14T17:00Z'));
 try {
   const review=vi.fn();
   const reflection='I’m wiped. I still want to keep reading.';
   const reply='You could try ten minutes of Reading. Want me to check tomorrow morning?';
   m.invoke.mockResolvedValueOnce({data:{reply}})
     .mockResolvedValueOnce({data:{reply:'Let me check.',checkWindow:{activity:'Reading',duration:10,day:'tomorrow',period:'morning'}}});
   m.read.mockResolvedValue({incomplete:false,events:[],tasks:[{id:'pickup',task_text:'School pickup',task_date:'2026-11-15',scheduled_time:'08:00',estimated_duration:30}]});
   render(<AgendaConversation mode="talk" companion={{companionId:'test'} as never} date="2026-11-10" options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()} onReviewOpenTime={review}/>);
   await speak(reflection,/Want me to check tomorrow morning/);
   expect(m.read).not.toHaveBeenCalled();
   await speak('Yes',/10 minutes for Reading/);
   expect(m.invoke.mock.calls[1][1].body).toMatchObject({localToday:'2026-11-14',conversationHistory:[{role:'user',content:reflection},{role:'assistant',content:reply}]});
   expect(m.read.mock.calls[0][0].task_date).toBe('2026-11-15');
   expect(screen.getByText(/8:30 AM to 8:40 AM/)).toBeVisible();
   expect(review).not.toHaveBeenCalled();
   fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
   await act(async()=>m.voice.onFinalResult!('Yes'));
   fireEvent.click(screen.getByRole('button',{name:'Send message'}));
   await waitFor(()=>expect(review).toHaveBeenCalledWith(expect.objectContaining({activity:'Reading',time:'08:30',duration:10})));
   expect(m.read).toHaveBeenCalledTimes(2);
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('cycles examples only while the expanded message field is empty and idle', () => {
 vi.useFakeTimers();
 try {
   render(<AgendaConversation mode="chat" date={date} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
   const input=screen.getByRole('textbox',{name:'Schedule message'});
   expect(input).toHaveAttribute('placeholder','How’s my day looking?');
   act(()=>vi.advanceTimersByTime(5000));
   expect(input).toHaveAttribute('placeholder','Can we talk something through?');
   fireEvent.focus(input);
   act(()=>vi.advanceTimersByTime(10000));
   expect(input).toHaveAttribute('placeholder','Can we talk something through?');
   fireEvent.change(input,{target:{value:'My draft'}});
   fireEvent.blur(input);
   act(()=>vi.advanceTimersByTime(5000));
   expect(input).toHaveValue('My draft');
   expect(input).toHaveAttribute('placeholder','Can we talk something through?');
   fireEvent.change(input,{target:{value:''}});
   act(()=>vi.advanceTimersByTime(5000));
   expect(input).toHaveAttribute('placeholder','How’s my campaign going?');
 } finally {vi.useRealTimers();}
});

describe('acting on schedule advice',()=>{
 const block={id:'extra',title:'Workout',day:'2026-11-15',at_time:'08:00',minutes:30,revision:'r1'};
 const show=()=>render(<AgendaConversation mode="talk" companion={{companionId:'test'} as never} date={date} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
 it('names the extra copy, applies the approved revision once, and reports it in the bubble',async()=>{
   m.rpc.mockResolvedValueOnce({data:[block,{...block,id:'keep'}]}).mockResolvedValueOnce({data:1});
   m.invoke.mockResolvedValue({data:{reply:'There is a duplicate workout.',inboxBlockIds:['extra']}});
   show();
   await speak('What would you recommend taking away first?',/Workout on Sun, Nov 15 at 8:00 AM for 30 minutes to Inbox/);
   expect(m.rpc).toHaveBeenCalledTimes(1);
   await speak('All right, do that',/Moved to Inbox/);
   expect(m.rpc).toHaveBeenLastCalledWith('companion_unschedule_blocks',{p_zone:source.timezone,p_blocks:[{id:'extra',revision:'r1'}]});
   await speak('do that',/already in Inbox/);
   expect(m.rpc).toHaveBeenCalledTimes(2);
 });
 it('refuses to treat recurring titles on separate dates as duplicates',async()=>{
   m.rpc.mockResolvedValue({data:[block,{...block,id:'other',day:'2026-11-16'}]});
   m.invoke.mockResolvedValue({data:{reply:'Remove the duplicate.',inboxBlockIds:['extra']}});
   show();
   await speak('Remove the duplicate workout',/couldn’t verify those exact blocks/);
   expect(m.rpc).toHaveBeenCalledTimes(1);
 });
 it('reports a changed proposal without claiming the change succeeded',async()=>{
   m.rpc.mockResolvedValueOnce({data:[block]}).mockResolvedValueOnce({error:{code:'P0001'}});
   m.invoke.mockResolvedValue({data:{reply:'Free up Sunday morning.',inboxBlockIds:['extra']}});
   show();
   await speak('Lighten my schedule',/Want me to do that/);
   await speak('yes',/Those blocks changed/);
 });
});

describe('follow-ups across conversation types',()=>{
 const reading={id:'read',task_text:'Reading',task_date:date,scheduled_time:'19:00',estimated_duration:30};
 const yoga={...reading,id:'yoga',task_text:'Yoga',scheduled_time:'07:00'};
 const schedule={tasks:[reading,yoga],events:[],incomplete:false};
 beforeEach(()=>{m.read.mockResolvedValue(schedule);m.update.mockResolvedValue({queued:false});});

 it('rechecks each alternative, including a second conflict, before moving only the named quest',async()=>{
   mount();
   await speak('Does eight work for Reading?',/Reading fits from 8:00 PM/);
   const booking={...reading,id:'appointment',task_text:'Appointment',scheduled_time:'21:29',estimated_duration:16};
   m.read.mockResolvedValue({...schedule,tasks:[...schedule.tasks,booking]});
   await speak('What about nine instead?',/overlaps Appointment.*9:45 PM.*use that time/);
   m.read.mockResolvedValue({...schedule,tasks:[...schedule.tasks,{...booking,estimated_duration:31}]});
   await speak('Use that time',/overlaps Appointment.*10:00 PM.*use that time/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Yes, go ahead',/Moved Reading to 10:00 PM to 10:30 PM/);
   expect(m.read).toHaveBeenCalledTimes(4);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'read',updates:{scheduled_time:'22:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
 });

 it('retries an unreadable calendar at the revised time and waits for fresh consent',async()=>{
   mount();
   await speak('Does eight work for Reading?',/Reading fits from 8:00 PM/);
   m.read.mockResolvedValueOnce({...schedule,incomplete:true,issues:['offline']});
   await speak('How about nine?',/offline/);
   await speak('Yes',/Reading fits from 9:00 PM to 9:30 PM/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Never mind',/leave it there/);
   await speak('Yes',/Which time and quest/);
   expect(m.update).not.toHaveBeenCalled();
 });

 it('uses the explicitly named reminder target and does not attach an unknown name to the previous quest',async()=>{
   m.single.mockResolvedValue({data:{...yoga,reminder_enabled:false}});
   mount();
   await speak('Does eight work for Reading?',/Reading fits/);
   await speak('Remind me ten minutes before Yoga',/6:50 AM, 10 minutes before Yoga/);
   await speak('Remind me fifteen minutes before Pottery',/couldn’t find pottery/i);
   expect(m.rpc).toHaveBeenCalledWith('companion_reminder_change',expect.objectContaining({p_id:'yoga',p_minutes:10,p_action:'add'}));
 });

 it('supports a title and then an occurrence as two spoken clarification turns',async()=>{
   m.read.mockResolvedValue({...schedule,tasks:[...schedule.tasks,{...reading,id:'early',scheduled_time:'07:45'}]});
   mount();
   await speak('Move it to 9 PM',/Which quest do you mean/);
   await speak('Reading',/Which occurrence/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('The later one',/Moved Reading to 9:00 PM/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'read',updates:{scheduled_time:'21:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
 });

 it('moves a proposal to another local day, keeps its length, and checks the new day before review',async()=>{
   vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
   try {
     const busy={...yoga,task_date:'2026-11-16',scheduled_time:'14:19',estimated_duration:11};
     m.read.mockResolvedValue({...schedule,tasks:[busy]});
     mount();
     await speak('Yoga tomorrow 2pm 20m',/Sun, Nov 15 is open from 2:00 PM to 2:20 PM/);
     await speak('Same time on Monday instead',/2:00 PM doesn’t fit.*Mon, Nov 16 is open from 2:30 PM to 2:50 PM/);
     await speak('What about Monday morning?',/Mon, Nov 16 is open from 8:00 AM to 8:20 AM/);
     expect(m.read.mock.calls.map(([d])=>d.task_date)).toEqual(['2026-11-15','2026-11-16','2026-11-16']);
     expect(m.add).not.toHaveBeenCalled();
   }finally{vi.useRealTimers();}
 });

 it('answers a personal follow-up as chat and lets yes continue that conversation',async()=>{
   render(<AgendaConversation mode="talk" companion={{companionId:'test'} as never} date={date} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
   await speak('Does eight work for Reading?',/Reading fits/);
   m.invoke.mockResolvedValueOnce({data:{reply:'That sounds like a lot. Want to talk about it?'}})
     .mockResolvedValueOnce({data:{reply:'What part of the day feels hardest?'}});
   await speak('I work 9 hours a day and feel drained',/sounds like a lot/);
   await speak('Yes',/What part of the day/);
   expect(m.update).not.toHaveBeenCalled();
   expect(m.read).toHaveBeenCalledTimes(1);
 });
});

it('keeps reminders on an unsaved proposal from changing a different quest',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   m.read.mockResolvedValue({tasks:[],events:[],incomplete:false});
   mount();
   await speak('Yoga tomorrow 2pm 45m',/2:00 PM to 2:45 PM/);
   await speak('Remind me ten minutes before it',/still a proposal/);
   await speak('How about Monday at noon instead?',/Mon, Nov 16 is open from 12:00 PM to 12:45 PM/);
   expect(m.add).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('keeps the offered alternative as the meaning of “same time” on a different day',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   const busy={id:'busy',task_date:'2026-11-15',task_text:'Class',scheduled_time:'14:00',estimated_duration:40};
   m.read.mockResolvedValue({tasks:[busy],events:[],incomplete:false});
   mount();
   await speak('Yoga tomorrow 2pm 20m',/2:40 PM to 3:00 PM/);
   await speak('Same time on Monday',/Mon, Nov 16 is open from 2:40 PM to 3:00 PM/);
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('never deletes a different saved activity or treats an undo question as a deletion',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   const task={id:'class',task_date:'2026-11-15',task_text:'Class',scheduled_time:'13:30',estimated_duration:30};
   m.read.mockResolvedValue({tasks:[task],events:[],incomplete:false});
   m.add.mockResolvedValue({id:'yoga',queued:false});
   mount();
   await speak('Can I fit 20 minutes of yoga after class tomorrow?',/2:00 PM to 2:20 PM/);
   await speak('Confirm it',/Scheduled Yoga/);
   await speak('Undo the run',/quest I scheduled was Yoga/);
   await speak('Undo that booking?',/To remove Yoga at 2:00 PM/);
   expect(m.remove).not.toHaveBeenCalled();
   m.single.mockResolvedValue({data:{id:'yoga',task_date:task.task_date,task_text:'Yoga',scheduled_time:'14:00',estimated_duration:20,completed:false},error:null});
   m.rpc.mockResolvedValue({data:'removed'});
   await speak('Undo that booking',/removed the 20-minute yoga/);
   expect(m.rpc).toHaveBeenCalledWith('companion_undo_booking',{p_id:'yoga'});
 }finally{vi.useRealTimers();}
});

it('asks again when the saved quest duration changes between the offer and confirmation',async()=>{
 const reading={id:'read',task_text:'Reading',task_date:date,scheduled_time:'19:30',estimated_duration:30};
 const schedule={tasks:[reading],events:[],incomplete:false};
 m.read.mockResolvedValueOnce(schedule).mockResolvedValue({...schedule,tasks:[{...reading,estimated_duration:60}]});
 m.update.mockResolvedValue({queued:false});
 mount();
 await speak('Does 8 work for Reading?',/8:00 PM to 8:30 PM/);
 await speak('Sounds good',/quest changed.*60 minutes.*8:00 PM to 9:00 PM/);
 expect(m.update).not.toHaveBeenCalled();
 await speak('All right, do that',/Moved Reading to 8:00 PM to 9:00 PM/);
 expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'read',updates:{scheduled_time:'20:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
});

it('does not reuse Reading when the next availability question explicitly names a different activity',async()=>{
 const task={id:'r',task_text:'Reading',task_date:date,scheduled_time:'19:00',estimated_duration:30};
 m.read.mockResolvedValue({tasks:[task],events:[],incomplete:false});
 mount();
 await speak('Does 8 work for Reading?',/Reading fits/);
 await speak('Would pottery fit at 9?',/couldn’t find pottery/);
 await speak('Yes',/Which time and quest/);
 expect(m.update).not.toHaveBeenCalled();
});

it('binds a dated shorthand correction to the proposal instead of drafting a quest named It',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   m.read.mockResolvedValue({tasks:[],events:[],incomplete:false});
   mount();
   await speak('Can I fit 45 minutes of yoga today?',/45 minutes for yoga/);
   await speak('Schedule it tomorrow at 3pm',/Sun, Nov 15 is open from 3:00 PM to 3:45 PM.*45 minutes for yoga/);
   await speak('Schedule it tomorrow at 4pm for 20m',/4:00 PM to 4:20 PM.*20 minutes for yoga/);
   expect(m.read.mock.calls.map(([d])=>d.task_text)).toEqual(['yoga','yoga','yoga']);
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('looks up pickup again on the new day and carries the agreed travel buffer and run length across',async()=>{
 vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
 try{
   const pickup={id:'sun',task_text:'School pickup',task_date:'2026-11-15',scheduled_time:'15:00',estimated_duration:20};
   const monday={...pickup,id:'mon',task_date:'2026-11-16',scheduled_time:'16:00'};
   m.read.mockResolvedValue({tasks:[pickup,monday],events:[],incomplete:false});
   mount();
   await speak('Can I fit a 20 minute run after school pickup tomorrow?',/3:20 PM to 3:40 PM/);
   await speak('Give me 15 minutes to get home',/3:35 PM to 3:55 PM/);
   await speak('What about Monday instead?',/School pickup ends at 4:20 PM.*15 minutes to get home.*4:35 PM to 4:55 PM/);
   expect(m.add).not.toHaveBeenCalled();
 }finally{vi.useRealTimers();}
});

it('carries corrections through the expanded text chat using the same scheduling conversation',async()=>{
 const reading={id:'read',task_text:'Reading',task_date:date,scheduled_time:'19:00',estimated_duration:30};
 m.read.mockResolvedValue({tasks:[reading],events:[],incomplete:false});
 render(<AgendaConversation mode="chat" date={date} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
 const input=screen.getByRole('textbox',{name:'Schedule message'});
 async function type(message:string,reply:RegExp){
   fireEvent.change(input,{target:{value:message}});
   fireEvent.click(screen.getByRole('button',{name:'Send schedule message'}));
   expect(await screen.findByText(reply)).toBeVisible();
 }
 await type('Does 8 work for Reading?',/Reading fits from 8:00 PM/);
 await type('Would nine fit instead?',/Reading fits from 9:00 PM/);
 await type('Never mind',/leave it there/);
 expect(m.start).not.toHaveBeenCalled();
 expect(m.update).not.toHaveBeenCalled();
});

describe('corrections while a decision is pending',()=>{
 const reading={id:'reading',task_text:'Reading',task_date:date,scheduled_time:'09:00',estimated_duration:30};
 beforeEach(()=>{
   m.read.mockResolvedValue({tasks:[reading],events:[],incomplete:false});
   m.update.mockResolvedValue({queued:false});
 });

 it('keeps the minutes when the user corrects only AM to PM, then checks a last-minute conflict',async()=>{
   mount();
   await speak('Does 8:15 work for Reading?',/8:15 AM to 8:45 AM/);
   const appointment={...reading,id:'dentist',task_text:'Appointment',scheduled_time:'20:44',estimated_duration:16};
   m.read.mockResolvedValue({tasks:[reading,appointment],events:[],incomplete:false});
   await speak('No, I meant PM',/8:15 PM to 8:45 PM overlaps Appointment.*9:00 PM/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Use that time',/Moved Reading to 9:00 PM to 9:30 PM/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'reading',updates:{scheduled_time:'21:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
 });

 it('keeps the day and duration when noon is corrected to midnight on an unsaved proposal',async()=>{
   vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00Z'));
   try{
     mount();
     await speak('Yoga tomorrow at noon for 20m',/Sun, Nov 15 is open from 12:00 PM to 12:20 PM/);
     await speak('Actually, I meant 12 AM',/Sun, Nov 15 is open from 12:00 AM to 12:20 AM.*20 minutes for yoga/);
     expect(m.add).not.toHaveBeenCalled();
   }finally{vi.useRealTimers();}
 });

 it('leaves the saved start in place when the user declines an alternative after an overlap',async()=>{
   const busy={...reading,id:'class',task_text:'Class',scheduled_time:'08:15'};
   m.read.mockResolvedValue({tasks:[reading,busy],events:[],incomplete:false});
   mount();
   await speak('Move Reading to 8 AM',/overlaps Class.*8:45 AM/);
   await speak('Actually, keep the original time',/leave Reading at its current time/);
   await speak('Yes',/Which time and quest/);
   expect(m.update).not.toHaveBeenCalled();
 });

 it('asks again if the order of two Reading sessions changes before “the later one”',async()=>{
   const morning={...reading,id:'first',scheduled_time:'07:00'};
   const evening={...reading,id:'second',scheduled_time:'17:00'};
   m.read.mockResolvedValue({tasks:[morning,evening],events:[],incomplete:false});
   mount();
   await speak('Move Reading to 9 PM',/Which quest do you mean/);
   m.read.mockResolvedValue({tasks:[{...morning,scheduled_time:'18:00'},evening],events:[],incomplete:false});
   await speak('The later one',/changed.*6:00 PM/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('The later one',/Moved Reading to 9:00 PM/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'first',updates:{scheduled_time:'21:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
 });

 it('uses the full title when one quest name is contained in another',async()=>{
   const club={...reading,id:'club',task_text:'Reading Club',scheduled_time:'19:00'};
   m.read.mockResolvedValue({tasks:[reading,club],events:[],incomplete:false});
   mount();
   await speak('Move Reading Club to 8 PM',/Moved Reading Club to 8:00 PM/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'club',updates:{scheduled_time:'20:00'},expectedOccurrence:expect.objectContaining({parentId:null})})]]);
 });

 it('does not move a completed quest when it was completed after the offer',async()=>{
   mount();
   await speak('Does 8 work for Reading?',/Reading fits/);
   m.read.mockResolvedValue({tasks:[{...reading,completed:true}],events:[],incomplete:false});
   await speak('Yes',/already complete/i);
   expect(m.update).not.toHaveBeenCalled();
 });
});

describe('calendar boundaries and undo',()=>{
 it.each([
   ['2026-11-15','00:05',10,/11:55 PM on Sat, Nov 14/],
   ['2027-03-14','03:05',15,/1:50 AM, 15 minutes before Reading/],
 ])('describes the reminder in local time for %s %s',async(day,time,minutes,reply)=>{
   const reading={id:'r',task_text:'Reading',task_date:day,scheduled_time:time,estimated_duration:30};
   m.read.mockResolvedValue({tasks:[reading],events:[],incomplete:false});
   m.single.mockResolvedValue({data:{...reading,reminder_enabled:false}});
   m.update.mockResolvedValue({queued:false});
   render(<AgendaConversation mode="talk" date={String(day)} options={source} refreshSources={async()=>source} onPlan={vi.fn()} onClose={vi.fn()}/>);
   await speak('Remind me '+minutes+' minutes before Reading',reply as RegExp);
   expect(m.rpc).toHaveBeenCalledWith('companion_reminder_change',expect.objectContaining({p_id:'r',p_minutes:minutes,p_action:'add'}));
 });
 it('distinguishes an already applied move from an unconfirmed proposal when switching to a second session',async()=>{
   vi.useFakeTimers({toFake:['Date']});
   vi.setSystemTime(new Date('2026-11-14T18:00:00Z'));
   try {
     const task={id:'read',task_text:'Reading',task_date:date,scheduled_time:'19:00',estimated_duration:30};
     m.read.mockImplementation(async()=>({tasks:[{...task}],events:[],incomplete:false}));
     m.update.mockImplementation(async({updates})=>{Object.assign(task,updates);return {queued:false};});
     mount();
     await speak('Move Reading to 9 PM',/Moved Reading to 9:00 PM/);
     await speak('Actually, make it a second one',/already moved Reading to 9:00 PM.*put it back at 7:00 PM/);
     expect(task.scheduled_time).toBe('21:00');
     await speak('Undo the move',/9:00 PM to 9:30 PM.*save this as a second session/);
     expect(task.scheduled_time).toBe('19:00');
     expect(m.rpc).not.toHaveBeenCalled();
   } finally {vi.useRealTimers();}
 });
 it('retains the undo when a conflicting meeting temporarily occupies the original slot',async()=>{
   const task={id:'read',task_text:'Reading',task_date:date,scheduled_time:'19:00',estimated_duration:30};
   const meeting={...task,id:'meeting',task_text:'Meeting',scheduled_time:'19:29'};
   let busy=false;
   m.read.mockImplementation(async()=>({tasks:busy?[{...task},meeting]:[{...task}],events:[],incomplete:false}));
   m.update.mockImplementation(async({updates})=>{Object.assign(task,updates);return {queued:false};});
   mount();
   await speak('Move Reading to 9 PM',/Moved Reading to 9:00 PM/);
   busy=true;
   await speak('Undo the move',/overlaps Meeting.*Reading is still at 9:00 PM/);
   expect(m.update).toHaveBeenCalledTimes(1);
   busy=false;
   await speak('Undo the move',/Reading is back at 7:00 PM to 7:30 PM/);
   expect(task.scheduled_time).toBe('19:00');
 });
});

it('applies “I meant PM” to the requested 8:15 even after offering a later conflict-free alternative',async()=>{
 const reading={id:'r',task_text:'Reading',task_date:date,scheduled_time:'09:30',estimated_duration:30};
 const busy={...reading,id:'class',task_text:'Class',scheduled_time:'08:14',estimated_duration:46};
 m.read.mockResolvedValue({tasks:[reading,busy],events:[],incomplete:false});
 mount();
 await speak('Does 8:15 AM work for Reading?',/overlaps Class.*9:00 AM/);
 await speak('I meant PM',/Reading fits from 8:15 PM to 8:45 PM/);
 expect(m.update).not.toHaveBeenCalled();
});

describe('moving one recurring Reading session',()=>{
 const template={id:'series',task_text:'Reading',task_date:'2026-11-13',scheduled_time:'20:00',estimated_duration:30,is_recurring:true,recurrence_pattern:'daily'};
 const occurrence={...template,id:'sat',task_date:date,parent_template_id:'series',is_recurring:false,recurrence_pattern:null};
 const next={...occurrence,id:'sun',task_date:'2026-11-15'};
 function calendar(rows=[{...template},{...occurrence},{...next}]){
   m.read.mockImplementation(async()=>({tasks:rows.map(t=>({...t})),events:[],incomplete:false}));
   m.update.mockImplementation(async({taskId,updates})=>{
     Object.assign(rows.find(row=>row.id===taskId)!,updates);
     return {queued:false};
   });
   return rows;
 }
 it('previews the concrete time, moves only the selected occurrence, and ignores repeated confirmation',async()=>{
   const rows=calendar();
   mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM.*just this occurrence/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Actually just this once',/Moved only.*Reading.*8:30 PM to 9:00 PM/);
   await speak('Actually just this once',/Which occurrence/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'sat',updates:{scheduled_time:'20:30'},expectedOccurrence:expect.objectContaining({parentId:'series',date,time:'20:00'})})]]);
   expect(rows.map(t=>[t.id,t.scheduled_time])).toEqual([['series','20:00'],['sat','20:30'],['sun','20:00']]);
   expect(m.add).not.toHaveBeenCalled();expect(m.remove).not.toHaveBeenCalled();
 });
 it('can correct back to earlier and undo only the occurrence',async()=>{
   const rows=calendar();
   mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   await speak('I meant earlier',/7:30 PM to 8:00 PM.*just this occurrence/i);
   await speak('Just this once',/Moved only.*Reading.*7:30 PM/);
   await speak('Undo the move',/Reading is back at 8:00 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','20:00','20:00']);
   expect(m.update.mock.calls.map(([v])=>v.taskId)).toEqual(['sat','sat']);
 });
 it('rechecks a last-minute conflict without treating the alternative as authorized',async()=>{
   const rows=calendar();
   mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   rows.push({...template,id:'call',task_text:'Call',task_date:date,is_recurring:false,recurrence_pattern:'none',scheduled_time:'20:59',estimated_duration:16});
   await speak('Actually, just this once',/overlaps Call.*9:15 PM/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Use that time',/Moved only.*Reading.*9:15 PM/);
   expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'sat',updates:{scheduled_time:'21:15'},expectedOccurrence:expect.objectContaining({parentId:'series',date,time:'20:00'})})]]);
 });
 it('can overlap the old slot of the same Reading and revise the new time before confirming',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back 15 minutes',/8:15 PM to 8:45 PM.*just this occurrence/i);
   await speak('Move it to 9 PM',/9:00 PM to 9:30 PM.*just this occurrence/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Actually just this once',/Moved only.*Reading.*9:00 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','21:00','20:00']);
 });
 it('asks which Reading when two sessions share a title and keeps the chosen session through confirmation',async()=>{
   const rows=calendar([{...occurrence,id:'morning',scheduled_time:'08:00',parent_template_id:'morning-series'}, {...occurrence}, {...next}, {...template}]);
   mount();
   await speak('Move Reading back half an hour',/Which quest do you mean/);
   await speak('The later one',/8:30 PM to 9:00 PM.*just this occurrence/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Actually just this once',/Moved only.*Reading.*8:30 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['08:00','20:30','20:00','20:00']);
 });
 it('stops if the occurrence belongs to a different series by the time it is confirmed',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   Object.assign(rows[1],{parent_template_id:'replacement'});
   await speak('Actually just this once',/occurrence changed/);
   expect(m.update).not.toHaveBeenCalled();
 });
 it('treats pushing one named session back as a single move and answers a scope question before confirmation',async()=>{
   const rows=calendar();mount();
   await speak('Push Reading back half an hour',/8:30 PM to 9:00 PM.*just this occurrence/i);
   await speak('Does that change the whole series?',/only.*Reading.*Nov 14.*8:30 PM/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Yes',/Moved only.*Reading.*8:30 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','20:30','20:00']);
 });
 it('lets someone cancel after asking about scope and drops the offer',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   await speak('Just this once?',/only.*Reading.*Nov 14.*8:30 PM/i);
   await speak('Actually, never mind',/leave.*there/i);
   await speak('Yes',/Which time and quest/);
   await speak('Just this once',/Which occurrence/);
   expect(m.update).not.toHaveBeenCalled();
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','20:00','20:00']);
 });
 it('switches to a different named series and calculates the shift from its own start',async()=>{
   const writing={...occurrence,id:'writing',task_text:'Writing',scheduled_time:'17:00',parent_template_id:'writing-series'};
   const rows=calendar([{...template},{...occurrence},{...next},writing]);mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   await speak('Actually, move Writing back fifteen minutes instead',/Writing.*5:15 PM to 5:45 PM/);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Just this once',/Moved only.*Writing.*5:15 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','20:00','20:00','17:15']);
 });
 it('requires a new confirmation if the length doubles before the move',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   rows[1].estimated_duration=60;
   await speak('Just this once',/quest changed.*8:30 PM to 9:30 PM/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Yes',/Moved only.*Reading.*8:30 PM to 9:30 PM/);
   expect(m.update).toHaveBeenCalledTimes(1);
 });
 it('does not move a same-name replacement if the original session disappears',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   rows[1].id='replacement';
   await speak('Just this once',/no longer scheduled/i);
   expect(m.update).not.toHaveBeenCalled();
 });
 it('asks for a date if a relative move would take an occurrence into tomorrow',async()=>{
   const rows=calendar([{...occurrence,scheduled_time:'23:45'},{...next}]);mount();
   await speak('Move Reading back half an hour',/crosses midnight.*date and time/i);
   expect(m.update).not.toHaveBeenCalled();
   expect(rows[1].scheduled_time).toBe('20:00');
 });
 it('remembers an earlier correction through a calendar outage and rechecks before committing',async()=>{
   const rows=calendar();mount();
   await speak('Move Reading back half an hour',/8:30 PM to 9:00 PM/);
   m.read.mockResolvedValueOnce({tasks:[],events:[],incomplete:true,issues:['offline']});
   await speak('I meant earlier',/offline/i);
   await speak('Try again',/7:30 PM to 8:00 PM.*just this occurrence/i);
   expect(m.update).not.toHaveBeenCalled();
   await speak('Just this once',/Moved only.*Reading.*7:30 PM/);
   expect(rows.map(t=>t.scheduled_time)).toEqual(['20:00','19:30','20:00']);
 });
 it('moves the first session only after confirming its dated exception',async()=>{
   vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-14T18:00:00Z'));
   try {
   const rows=calendar([{...template,task_date:date},{...next}]);mount();
   m.rpc.mockImplementation(async(_,args)=>{rows[0].scheduled_time=args.p_to;return {data:'applied'};});
   await speak('Move Reading back half an hour',/8:30 PM.*just this occurrence/i);
   expect(m.rpc).not.toHaveBeenCalled();
   await speak('Actually just this once',/Moved only.*8:30 PM/);
   expect(rows.map(row=>row.scheduled_time)).toEqual(['20:30','20:00']);
   await speak('Undo',/Reading is back at 8:00 PM/);
   expect(rows.map(row=>row.scheduled_time)).toEqual(['20:00','20:00']);
   expect(m.update).not.toHaveBeenCalled();
   } finally {vi.useRealTimers();}
 });
});

describe('moving the next scheduled session across Agenda dates', () => {
  // Saturday evening in Los Angeles, already Sunday in UTC.
  beforeEach(() => { vi.useFakeTimers({toFake:['Date']}); vi.setSystemTime(new Date('2026-11-15T04:15:00Z')); });
  afterEach(() => vi.useRealTimers());

  function scenario(viewDate: string, review = vi.fn()) {
    const session = (id:string, day:string, time:string, overrides = {}) => ({
      id, task_text:'Reading', task_date:day, scheduled_time:time, estimated_duration:30,
      is_recurring:false, parent_template_id:'series', completed:false, ...overrides,
    });
    const rows = [
      session('next-week','2026-11-21','20:00'), session('series','2026-11-10','20:00',{parent_template_id:null,is_recurring:true,recurrence_pattern:'daily'}),
      session('friday','2026-11-13','20:00'), session('earlier-today',date,'19:00'),
      session('done',date,'20:20',{completed:true}), session('skipped',date,'20:25',{session_outcome:'skipped'}),
      session('removed',date,'20:28',{excluded_from_planner_at:'2026-11-14T06:00Z'}),
      session('sunday','2026-11-15','20:00'), session('tonight',date,'20:45'),
    ];
    m.read.mockImplementation(async (draft, _options, range) => ({
      tasks: rows.filter(row => range ? row.task_date >= range.startDate && row.task_date <= range.throughDate : row.task_date === draft.task_date),
      incomplete:false, events:[],
    }));
    m.update.mockImplementation(async ({taskId,updates}) => {
      Object.assign(rows.find(row => row.id === taskId)!, updates);
      return {queued:false};
    });
    render(<AgendaConversation mode="talk" date={viewDate} onReviewOpenTime={review} options={source} refreshSources={async()=>source} onClose={()=>{}} onPlan={vi.fn()}/>);
    return rows;
  }

  it.each(['2026-11-13','2026-11-21'])('selects tonight from the actual clock when viewing %s and only moves that session',async viewDate=>{
    const rows=scenario(viewDate);
    const before=rows.map(row=>row.scheduled_time);
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14.*8:45 PM.*9:00 PM to 9:30 PM/);
    expect(m.update).not.toHaveBeenCalled();
    await speak('Does that change the whole series?',/Only.*Reading.*Sat, Nov 14.*9:00 PM/);
    await speak('Just this once',/Moved only.*Reading.*Sat, Nov 14.*9:00 PM/);
    expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'tonight',expectedOccurrence:expect.objectContaining({date,parentId:'series'})})]]);
    expect(rows.map(row=>row.scheduled_time)).toEqual(before.map((value,index)=>rows[index].id==='tonight'?'21:00':value));
    await speak('Undo the move',/Reading is back at 8:45 PM/);
    expect(rows.map(row=>row.scheduled_time)).toEqual(before);
  });

  it.each(['normal','lost save reply','lost undo reply','request never arrived'])('keeps the original when confirming a second Reading, reopening and undoing (%s)',async interruption=>{
    const rows=scenario('2026-11-21');
    const before=structuredClone(rows);
    const receipts=new Map<string,{id:string,state:string}>();
    let interrupted=false;
    m.rpc.mockImplementation(async (name,args)=>{
      expect(name).toBe('companion_second_session');
      expect(args.p_original).toBe('tonight');
      const receipt=receipts.get(args.p_operation);
      if (args.p_action==='save' && !receipt) {
        if (!interrupted && interruption==='request never arrived') {
          interrupted=true;return {error:{code:'NETWORK'}};
        }
        const id='new-reading';
        rows.push({...rows[0],id,task_date:args.p_day,scheduled_time:args.p_time,estimated_duration:args.p_minutes,parent_template_id:null});
        receipts.set(args.p_operation,{id,state:'saved'});
      }
      if (args.p_action==='undo' && receipt?.state==='saved') {
        rows.splice(rows.findIndex(row=>row.id===receipt.id),1);
        receipt.state='undone';
      }
      if (!interrupted && ((args.p_action==='save' && interruption==='lost save reply') || (args.p_action==='undo' && interruption==='lost undo reply'))) {
        interrupted=true;return {error:{code:'NETWORK'}};
      }
      return {data:receipts.get(args.p_operation) ?? {state:'missing'}};
    });
    const reopen=()=>{
      cleanup();
      sessionStorage.clear();
      render(<AgendaConversation mode="talk" date="2026-11-17" options={source} refreshSources={async()=>source} onClose={()=>{}} onPlan={vi.fn()}/>);
    };
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14.*9:00 PM/);
    await speak('Actually, make it a second one instead',/That time filled up.*Sat, Nov 14.*9:15 PM to 9:45 PM.*save this as a second session/i);
    expect(rows).toEqual(before);
    const missedSave=interruption==='lost save reply' || interruption==='request never arrived';
    await speak('Confirm it',missedSave ? /couldn’t verify/ : /Saved a second Reading/);
    reopen();
    if (missedSave) await speak('Try again',/Saved a second Reading/);
    expect(rows.filter(row=>row.id==='new-reading')).toEqual([expect.objectContaining({task_date:date,scheduled_time:'21:15',estimated_duration:30,parent_template_id:null})]);
    expect(rows.filter(row=>row.id!=='new-reading')).toEqual(before);
    await speak('Undo it',interruption==='lost undo reply' ? /couldn’t verify/ : /removed the second Reading/);
    if (interruption==='lost undo reply') {reopen();await speak('Try again',/removed the second Reading/);}
    expect(new Set(m.rpc.mock.calls.map(([,args])=>args.p_operation)).size).toBe(1);
    expect(rows).toEqual(before);
    expect(m.update).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('separates a question, a lost save, a status check and a cancellation after reopening',async()=>{
    scenario('2026-11-21');
    m.rpc.mockImplementation(async(_,args)=>args.p_action==='save' ? {error:{code:'NETWORK'}} :
      {data:{state:args.p_action==='cancel' ? 'undone' : 'missing'}});
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14/);
    await speak('Actually, make it a second one instead',/9:15 PM to 9:45 PM/);
    await speak('Save it?',/Want me to save/);
    expect(m.rpc).not.toHaveBeenCalled();
    await speak('Confirm it',/couldn’t verify/);
    await speak('Check again',/don’t see a saved second/);
    cleanup();sessionStorage.clear();mount();
    await speak('Cancel',/Cancelled/);
    expect(m.rpc.mock.calls.map(([,args])=>args.p_action)).toEqual(['save','status','cancel']);
    await speak('Try again',/Cancelled/);
    expect(m.rpc).toHaveBeenCalledTimes(3);
  });
  it('asks again when the last minute fills and lets the user cancel the new slot',async()=>{
    const rows=scenario('2026-11-21');
    const before=structuredClone(rows);
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14/);
    await speak('Actually, make it a second one instead',/9:15 PM to 9:45 PM/);
    rows.push({...rows[0],id:'late-booking',task_text:'Appointment',task_date:date,scheduled_time:'21:44',estimated_duration:16});
    await speak('Confirm it',/That time filled up.*10:00 PM to 10:30 PM/);
    expect(m.rpc).not.toHaveBeenCalled();
    await speak('Never mind',/dropped the second session/);
    expect(m.update).not.toHaveBeenCalled();
    expect(rows.filter(row=>row.id!=='late-booking')).toEqual(before);
  });

  it('requires an actual offer after a failed calendar read',async()=>{
    scenario('2026-11-21');
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14/);
    m.read.mockResolvedValueOnce({tasks:[],events:[],incomplete:true,issues:['timeout']});
    await speak('Actually, make it a second one instead',/try again|timed out/i);
    await speak('Confirm it',/9:15 PM to 9:45 PM.*save this as a second session/i);
    expect(m.rpc).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });

  it('abandons an unsaved new Reading when the user asks to move an existing session',async()=>{
    const review=vi.fn();scenario('2026-11-21',review);
    await speak('Schedule Reading tomorrow at 10 AM for 20 minutes',/10:00 AM to 10:20 AM/i);
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14.*9:00 PM to 9:30 PM/);
    await speak('Yes',/Moved only.*Sat, Nov 14/);
    expect(m.update.mock.calls.map(([change])=>change.taskId)).toEqual(['tonight']);
    expect(review).not.toHaveBeenCalled();expect(m.add).not.toHaveBeenCalled();
  });

  it.each(['missing','pending move'])('hands an explicitly requested new Reading to review after a %s',async state=>{
    const review=vi.fn();const rows=scenario('2026-11-21',review);
    if(state==='missing') rows.length=0;
    await speak('Move my next Reading session to 9',state==='missing'?/couldn’t find an upcoming Reading/i:/Reading on Sat, Nov 14/);
    await speak('Then create another one tomorrow at 10 AM for 20 minutes',/Sun, Nov 15.*10:00 AM to 10:20 AM.*20 minutes for reading/i);
    fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
    await act(async()=>m.voice.onFinalResult!('Yes'));
    fireEvent.click(screen.getByRole('button',{name:'Send message'}));
    await waitFor(()=>expect(review).toHaveBeenCalledWith(expect.objectContaining({activity:expect.stringMatching(/^reading$/i),date:'2026-11-15',time:'10:00',duration:20})));
    expect(m.update).not.toHaveBeenCalled();expect(m.add).not.toHaveBeenCalled();
  });

  it('lets the user choose creation first and give the date in the next turn',async()=>{
    const review=vi.fn();const rows=scenario('2026-11-21',review);rows.length=0;
    await speak('Move my next Reading session to 9',/couldn’t find an upcoming Reading/i);
    await speak('Then create one',/When would you like a new Reading session/i);
    await speak('Tomorrow at 11 AM',/Sun, Nov 15.*11:00 AM to 11:30 AM.*reading/i);
    await speak('Never mind',/leave.*there/i);
    await speak('Yes',/Which time and quest/);
    expect(review).not.toHaveBeenCalled();expect(m.add).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
  });

  it('keeps an offline calendar check from becoming a creation or a move',async()=>{
    scenario('2026-11-21');
    m.read.mockResolvedValueOnce({tasks:[],events:[],incomplete:true,issues:['offline']});
    await speak('Move my next Reading session to 9',/offline/i);
    await speak('Yes',/Which time and quest/);
    expect(m.add).not.toHaveBeenCalled();expect(m.update).not.toHaveBeenCalled();
  });
  it('previews a morning standalone Reading and does not turn it into a recurring quest',async()=>{
    const rows=scenario('2026-11-21');
    rows.length=1;Object.assign(rows[0],{id:'standalone',task_date:'2026-11-15',scheduled_time:'08:00',parent_template_id:null});
    await speak('Move my next Reading session to nine',/Sun, Nov 15.*8:00 AM.*9:00 AM to 9:30 AM/);
    expect(m.update).not.toHaveBeenCalled();
    await speak('Just this once',/Moved only.*Sun, Nov 15.*9:00 AM/);
    expect(m.update.mock.calls).toEqual([[expect.objectContaining({taskId:'standalone',expectedOccurrence:expect.objectContaining({date:'2026-11-15',parentId:null})})]]);
    expect(m.add).not.toHaveBeenCalled();
  });

  it('answers without writing or creating a duplicate when the next Reading is already at nine',async()=>{
    const rows=scenario('2026-11-21');rows[rows.length-1].scheduled_time='21:00';
    await speak('Move my next Reading session to 9',/Sat, Nov 14.*already scheduled for 9:00 PM to 9:30 PM/);
    expect(m.update).not.toHaveBeenCalled();expect(m.add).not.toHaveBeenCalled();
  });
  it('clarifies a tie between two equally upcoming Reading sessions without changing either',async()=>{
    const rows=scenario('2026-11-13');
    rows.push({...rows[rows.length-1],id:'other',parent_template_id:'other-series'});
    await speak('Move my next Reading session to 9',/Multiple Reading.*Sat, Nov 14.*8:45 PM/i);
    expect(m.update).not.toHaveBeenCalled();expect(m.add).not.toHaveBeenCalled();
  });
  it('does not substitute Sunday if the proposed Saturday occurrence disappears',async()=>{
    const rows=scenario('2026-11-21');
    await speak('Move my next Reading session to 9',/Reading on Sat, Nov 14/);
    rows.splice(rows.findIndex(row=>row.id==='tonight'),1);
    await speak('Yes',/no longer scheduled/i);
    expect(m.update).not.toHaveBeenCalled();
  });

  it('recognizes an existing Reading before offering a second session and can move the original', async () => {
    const review = vi.fn(); scenario('2026-11-21', review);
    await speak('Schedule Reading tomorrow at 8 PM for 30 minutes', /already.*Reading.*Sun, Nov 15.*8:00 PM/i);
    await speak('Move it to 9 PM', /Reading on Sun, Nov 15.*9:00 PM to 9:30 PM/);
    await speak('Yes', /Moved only.*Reading.*Sun, Nov 15.*9:00 PM/);
    expect(m.update.mock.calls.map(([change]) => change.taskId)).toEqual(['sunday']);
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled();
  });

  it('does not choose between moving and creating on a bare yes and remembers the original through clarification', async () => {
    const review=vi.fn(); scenario('2026-11-21',review);
    await speak('Schedule Reading tomorrow at 8 PM', /already.*Reading.*Sun, Nov 15/i);
    await speak('Yes', /move the existing Reading or create/i);
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
    await speak('Move the original', /what time.*existing Reading/i);
    await speak('9 PM', /Reading on Sun, Nov 15.*9:00 PM/);
    await speak('Just this once', /Moved only.*Sun, Nov 15.*9:00 PM/);
    expect(m.update.mock.calls.map(([change]) => change.taskId)).toEqual(['sunday']);
  });

  it('spots the same quest added on another device before opening creation review', async () => {
    const review = vi.fn(); const rows = scenario('2026-11-21', review);
    await speak('Schedule Writing tomorrow at 10 AM for 20 minutes', /10:00 AM to 10:20 AM/);
    rows.push({...rows[0],id:'writing',task_text:'Writing',task_date:'2026-11-15',scheduled_time:'10:00',estimated_duration:20});
    await speak('Yes', /already.*Writing.*Sun, Nov 15.*10:00 AM/i);
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });

  it('allows an explicitly separate Reading after identifying an existing one', async () => {
    const review = vi.fn(); scenario('2026-11-21', review);
    await speak('Schedule Reading tomorrow at 8 PM for 30 minutes', /already.*Reading.*Sun, Nov 15.*8:00 PM/i);
    await speak('Create another one tomorrow at 8:30 PM for 15 minutes', /8:30 PM to 8:45 PM.*reading/i);
    fireEvent.click(screen.getByRole('button',{name:'Talk back'}));
    await act(async()=>m.voice.onFinalResult!('Yes'));
    fireEvent.click(screen.getByRole('button',{name:'Send message'}));
    await waitFor(()=>expect(review).toHaveBeenCalledWith(expect.objectContaining({date:'2026-11-15',time:'20:30',duration:15})));
    expect(m.add).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });

  it.each(["Don't add Reading tomorrow at 10 AM", "Don’t create Reading tomorrow at 10 AM"])('honors the stop in %s', async message => {
    const review = vi.fn(); scenario('2026-11-21', review);
    await speak('Schedule Reading tomorrow at 10 AM for 20 minutes', /10:00 AM to 10:20 AM/);
    await speak(message, /leave.*there/i);
    await speak('Yes', /Which time and quest/);
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled(); expect(m.update).not.toHaveBeenCalled();
  });

  it('keeps a tentative statement out of the quest title', async () => {
    const review = vi.fn(); scenario('2026-11-21', review);
    await speak('I might read tomorrow at 10 AM', /What would you like to plan|want.*check|want.*look/i);
    expect(screen.queryByText(/minutes for i might read/i)).toBeNull();
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled();
  });

  it('rejects a 19-minute gap for a new 20-minute quest but accepts an exact 20-minute gap', async () => {
    const review=vi.fn(); const rows=scenario('2026-11-21',review);
    const call = {...rows[0],id:'call',task_text:'Call',task_date:'2026-11-15',scheduled_time:'10:19',estimated_duration:16};
    rows.push(call);
    await speak('Schedule Writing tomorrow at 10 AM for 20 minutes', /10:00 AM doesn’t fit.*10:35 AM to 10:55 AM/);
    call.scheduled_time='10:20';
    await speak('What about 10 AM instead?', /10:00 AM to 10:20 AM/);
    expect(review).not.toHaveBeenCalled(); expect(m.add).not.toHaveBeenCalled();
  });

  it('finds tomorrow after the last session today and rechecks conflicts on that date',async()=>{
    const rows=scenario('2026-11-13');
    vi.setSystemTime(new Date('2026-11-15T06:30:00Z'));
    await speak('Move my next Reading session to 9',/Reading on Sun, Nov 15.*9:00 PM to 9:30 PM/);
    rows.push({...rows[0],id:'call',task_text:'Call',task_date:'2026-11-15',scheduled_time:'21:29',estimated_duration:16});
    await speak('Yes',/overlaps Call.*9:45 PM/);
    expect(m.update).not.toHaveBeenCalled();
    await speak('Use that time',/Moved only.*Reading.*Sun, Nov 15.*9:45 PM/);
    expect(m.update.mock.calls[0][0].taskId).toBe('sunday');
  });
});

it('undoes the latest reminder after reopening on a different day, retaining the move',async()=>{
 const reading={id:'reading',task_text:'Reading',task_date:date,scheduled_time:'20:00',estimated_duration:30,reminder_enabled:false};
 m.read.mockImplementation(async()=>({tasks:[reading],events:[],incomplete:false}));
 m.single.mockImplementation(async()=>({data:reading}));
 m.update.mockImplementation(async({updates})=>{Object.assign(reading,updates);return {queued:false};});
 m.rpc.mockImplementation(async(_,args)=>{reading.reminder_enabled=args.p_action==='add';return {data:reading.reminder_enabled?'added':'undone'};});
 mount();
 await speak('Move Reading to 9 PM',/Moved Reading/);
 await speak('Remind me ten minutes before Reading',/Reminder set/);
 cleanup();sessionStorage.clear();
 render(<AgendaConversation mode="talk" date="2026-11-19" options={source} refreshSources={async()=>source} onClose={()=>{}} onPlan={vi.fn()}/>);
 await speak('Undo',/restored the previous reminder/);
 expect(reading).toMatchObject({scheduled_time:'21:00',reminder_enabled:false});
 expect(m.update).toHaveBeenCalledTimes(1);
});

it('previews a shorter Reading and reminder together, rechecks the last minute and restores all fields on undo',async()=>{
 const reading={id:'reading',task_text:'Reading',task_date:date,scheduled_time:'20:00',estimated_duration:30};
 const next={...reading,id:'next',task_text:'Class',scheduled_time:'21:25'};
 m.read.mockImplementation(async()=>({tasks:[reading,next],events:[],incomplete:false}));
 m.rpc.mockImplementation(async(_,args)=>({data:args.p_action==='inspect'?{state:'offered',revision:'row1'}:
   {state:args.p_action==='undo'?'undone':'saved'}}));
 mount();
 await speak('Move Reading to nine, make it twenty minutes, and remind me ten minutes before',/9:00 PM to 9:20 PM.*8:50 PM/);
 next.scheduled_time='21:19';
 await speak('Confirm it',/overlaps Class/);
 expect(m.rpc.mock.calls.map(([,args])=>args.p_action)).toEqual(['inspect']);
 next.scheduled_time='21:25';
 await speak('Yes',/Moved Reading to 9:00 PM to 9:20 PM.*8:50 PM/);
 cleanup();sessionStorage.clear();mount();
 await speak('Undo',/restored the time, duration and reminders/);
 expect(m.rpc.mock.calls.map(([,args])=>args.p_action)).toEqual(['inspect','save','undo']);
});

it.each([true,false])('checks a reminder after a lost reply without adding it again, saved=%s',async(saved)=>{
 const reading={id:'reading',task_text:'Reading',task_date:date,scheduled_time:'20:00',estimated_duration:30,reminder_enabled:false};
 m.read.mockResolvedValue({tasks:[reading],events:[],incomplete:false});
 m.single.mockResolvedValue({data:reading});
 m.rpc.mockImplementation(async(_,args)=>{
   if(args.p_action==='add') return {error:{code:'NETWORK'}};
   if(args.p_action==='status') return {data:saved?'added':'missing'};
   return {data:'undone'};
 });
 mount();
 await speak('Remind me ten minutes before Reading',/couldn’t verify the reminder/);
 cleanup();sessionStorage.clear();mount();
 await speak('Check again',saved?/Reminder set for 7:50 PM/:/don’t see a saved reminder/);
 if(!saved) await speak('Cancel',/reminder change is closed/);
 const calls=m.rpc.mock.calls.map(([,args])=>args);
 expect(calls.map(args=>args.p_action)).toEqual(saved?['add','status']:['add','status','cancel']);
 expect(new Set(calls.map(args=>args.p_operation)).size).toBe(1);
});
