import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,it,expect,vi} from 'vitest';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {useCampaignScheduleReview} from './useCampaignScheduleReview';
import type {QuestScheduleDraft} from '@/utils/questScheduleConflicts';
const m=vi.hoisted(()=>({load:vi.fn(),reload:vi.fn(),epoch:vi.fn()}));
vi.mock('@/utils/plannerSync',()=>({getPlannerRemoteSyncEpoch:m.epoch}));
vi.mock('@/services/questScheduleAvailability',()=>({loadQuestScheduleAvailability:m.load}));
vi.mock('./useCalendarIntegrations',()=>({useCalendarIntegrations:()=>({connections:[],settings:{},isLoading:false,hasLoadError:false,reloadScheduleSources:m.reload})}));
const first:QuestScheduleDraft={id:'a',task_text:'Read',task_date:'2026-10-28',scheduled_time:'09:00',estimated_duration:30};
function Harness({onSave=vi.fn(),onError=vi.fn(),userId='u',drafts=[first]}:{onSave?:(d:QuestScheduleDraft[])=>void;onError?:(e:unknown)=>void;userId?:string;drafts?:QuestScheduleDraft[]}){
 const review=useCampaignScheduleReview(userId);return <><button disabled={review.checking} onClick={async()=>{try {const chosen=await review.review(drafts);if(chosen)onSave(chosen);}catch(error){onError(error);}}}>Create</button>{review.conflictDialog}</>;
}
beforeEach(()=>{vi.clearAllMocks();m.epoch.mockReturnValue(0);m.reload.mockResolvedValue({connections:[],visibleCalendars:{},calendarsLoading:false});m.load.mockResolvedValue({tasks:[],events:[],incomplete:false});});
it('checks overlaps inside the draft and uses the explicitly selected next time',async()=>{
 const save=vi.fn();render(<Harness onSave={save} drafts={[first,{...first,id:'b',task_text:'Exercise'}]}/>);fireEvent.click(screen.getByText('Create'));
 expect(await screen.findByText('A little overlap')).toBeInTheDocument();expect(save).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:/Next available time/}));await waitFor(()=>expect(save).toHaveBeenCalledWith([first,expect.objectContaining({scheduled_time:'09:30'})]));expect(m.load).toHaveBeenCalledTimes(1);
});
it('allows a deliberate overlap only after explicit confirmation',async()=>{
 m.load.mockResolvedValue({tasks:[{...first,id:'existing',task_text:'Work'}],events:[],incomplete:false});const save=vi.fn();render(<Harness onSave={save}/>);fireEvent.click(screen.getByText('Create'));fireEvent.click(await screen.findByText('Keep this time'));await waitFor(()=>expect(save).toHaveBeenCalledWith([first]));
});
it('cancels the whole campaign without saving an earlier approved activity',async()=>{
 const save=vi.fn();render(<Harness onSave={save} drafts={[first,{...first,id:'b'}]}/>);fireEvent.click(screen.getByText('Create'));fireEvent.click(await screen.findByText('Go back'));await waitFor(()=>expect(screen.getByText('Create')).not.toBeDisabled());expect(save).not.toHaveBeenCalled();
});
it('requires review for missing calendar data and never advertises a free time',async()=>{
 m.load.mockResolvedValue({tasks:[],events:[],incomplete:true});const save=vi.fn();render(<Harness onSave={save}/>);fireEvent.click(screen.getByText('Create'));await screen.findByText(/Some schedule information/);expect(screen.queryByText('Next available time')).not.toBeInTheDocument();expect(save).not.toHaveBeenCalled();
});
it('discards a lookup after account change and permits a new lookup',async()=>{
 let finish!:(value:unknown)=>void;m.load.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve;}));const save=vi.fn();const view=render(<Harness onSave={save}/>);fireEvent.click(screen.getByText('Create'));await waitFor(()=>expect(m.load).toHaveBeenCalled());view.rerender(<Harness onSave={save} userId="new"/>);
 await act(async()=>finish({tasks:[],events:[],incomplete:false}));expect(save).not.toHaveBeenCalled();fireEvent.click(screen.getByText('Create'));await waitFor(()=>expect(save).toHaveBeenCalledOnce());
});
it('checks external calendar events',async()=>{
 const start=new Date('2026-10-28T09:00:00').toISOString(),end=new Date('2026-10-28T10:00:00').toISOString();
 m.load.mockResolvedValue({tasks:[],events:[{id:'cal',provider:'apple',calendarId:'work',title:'Meeting',startDate:start,endDate:end,taskDate:'2026-10-28',isAllDay:false}],incomplete:false});render(<Harness/>);fireEvent.click(screen.getByText('Create'));expect(await screen.findByText('Meeting')).toBeInTheDocument();
});

it('refuses to save stale approval when Agenda changes during review',async()=>{
 m.load.mockResolvedValue({tasks:[{...first,id:'existing',task_text:'Work'}],events:[],incomplete:false});const save=vi.fn(),error=vi.fn();render(<Harness onSave={save} onError={error}/>);fireEvent.click(screen.getByText('Create'));
 await screen.findByText('Keep this time');m.epoch.mockReturnValue(1);fireEvent.click(screen.getByText('Keep this time'));
 await waitFor(()=>expect(error).toHaveBeenCalledWith(expect.objectContaining({message:expect.stringContaining('Your draft is safe')})));expect(save).not.toHaveBeenCalled();
});
it('ignores a pending review after unmount',async()=>{
 const save=vi.fn();const view=render(<Harness onSave={save} drafts={[first,{...first,id:'b'}]}/>);fireEvent.click(screen.getByText('Create'));await screen.findByText('Keep this time');view.unmount();await act(async()=>{});expect(save).not.toHaveBeenCalled();
});

it.each([false,true])('refreshes a long review and only saves if availability is unchanged (changed: %s)',async(changed)=>{
 const snapshot={tasks:[{...first,id:'existing',task_text:'Work'}],events:[],incomplete:false};m.load.mockResolvedValueOnce(snapshot).mockResolvedValue({...snapshot,tasks:changed?[...snapshot.tasks,{...first,id:'new',task_text:'A new meeting'}]:snapshot.tasks});
 const save=vi.fn(),error=vi.fn();const realNow=Date.now;let offset=0;const clock=vi.spyOn(Date,'now').mockImplementation(()=>realNow()+offset);
 try {
  render(<Harness onSave={save} onError={error}/>);fireEvent.click(screen.getByText('Create'));await screen.findByText('Keep this time');offset=121_000;fireEvent.click(screen.getByText('Keep this time'));
  await waitFor(()=>expect(m.load).toHaveBeenCalledTimes(2));
  if(changed){await waitFor(()=>expect(error).toHaveBeenCalledOnce());expect(save).not.toHaveBeenCalled();}
  else {await waitFor(()=>expect(save).toHaveBeenCalledWith([first]));expect(error).not.toHaveBeenCalled();}
 }finally{clock.mockRestore();}
});

it('keeps a two-task campaign inside its builder on conflict, cancellation and retry',async()=>{
 const save=vi.fn(), close=vi.fn();
 render(<Dialog open onOpenChange={close}><DialogContent><DialogTitle>Campaign draft</DialogTitle><DialogDescription>Two scheduled tasks</DialogDescription>
   <Harness onSave={save} drafts={[first,{...first,id:'b',task_text:'Exercise'}]}/>
 </DialogContent></Dialog>);
 fireEvent.click(screen.getByText('Create'));
 const panel=await screen.findByRole('region',{name:'Review campaign times'});
 expect(screen.getByRole('dialog')).toContainElement(panel);
 expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
 fireEvent.click(screen.getByText('Go back'));
 await waitFor(()=>expect(screen.getByText('Create')).not.toBeDisabled());
 expect(close).not.toHaveBeenCalled();expect(save).not.toHaveBeenCalled();
 fireEvent.click(screen.getByText('Create'));
 fireEvent.click(await screen.findByRole('button',{name:/Next available time/}));
 await waitFor(()=>expect(save).toHaveBeenCalledWith([first,expect.objectContaining({scheduled_time:'09:30'})]));
 expect(save).toHaveBeenCalledTimes(1);expect(close).not.toHaveBeenCalled();
});
