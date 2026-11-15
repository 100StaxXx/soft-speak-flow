import {fireEvent,render,screen,waitFor,cleanup} from '@testing-library/react';
import {beforeEach,afterEach,it,expect,vi} from 'vitest';
import {QuickTutorialCampaign} from './QuickTutorialCampaign';
const m=vi.hoisted(()=>({generate:vi.fn(),create:vi.fn(),active:[] as unknown[],draft:null as any}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'test'}})}));
vi.mock('@/hooks/useEpics',()=>({useEpics:()=>({createEpic:m.create,isCreating:false,activeEpics:m.active})}));
vi.mock('@/features/quest-planner/usePlannerPreferences',()=>({usePlannerPreferences:()=>({preferences:{interests:['Cooking','Reading']}})}));
vi.mock('@/hooks/useJourneySchedule',()=>({useJourneySchedule:()=>({generateSchedule:m.generate,isLoading:false})}));
vi.mock('@/components/Pathfinder',()=>({Pathfinder:({resumeDraft,onCreateEpic}:any)=>{m.draft=resumeDraft;return <button onClick={()=>onCreateEpic({title:resumeDraft.epicTitle})}>Save reviewed plan</button>;}}));
beforeEach(()=>{vi.clearAllMocks();m.active=[];m.draft=null;m.generate.mockResolvedValue({rituals:[{title:'Practice'}],milestones:[{title:'First step'}]});m.create.mockResolvedValue({});});
afterEach(cleanup);
function answer(){fireEvent.change(screen.getByLabelText('What would you like to work toward?'),{target:{value:'Cook two new recipes'}});fireEvent.change(screen.getByLabelText('Where are you starting, and what would progress look like?'),{target:{value:'Beginner; learn three dinners'}});fireEvent.change(screen.getByLabelText('What fits your week?'),{target:{value:'Tuesday and Thursday, 30 minutes'}});}
it('preserves the goal and weekly rhythm, and saves only after review',async()=>{
 const created=vi.fn();render(<QuickTutorialCampaign onClose={vi.fn()} onCreated={created}/>);answer();fireEvent.click(screen.getByText('Draft my campaign'));
 await screen.findByText('Save reviewed plan');expect(m.create).not.toHaveBeenCalled();expect(m.generate.mock.calls[0][0]).toMatchObject({starterPlan:true,goal:'Cook two new recipes',clarificationAnswers:{weekly_rhythm:'Tuesday and Thursday, 30 minutes'}});
 expect(m.draft).toMatchObject({step:'timeline',privateCampaign:true,epicTitle:'Cook two new recipes',epicWhy:''});fireEvent.click(screen.getByText('Save reviewed plan'));await waitFor(()=>expect(created).toHaveBeenCalledOnce());expect(m.create).toHaveBeenCalledOnce();
});
it('keeps answers after a failure and allows retry without duplicate generation',async()=>{
 m.generate.mockRejectedValueOnce(new Error('Please retry'));render(<QuickTutorialCampaign onClose={vi.fn()} onCreated={vi.fn()}/>);answer();const button=screen.getByText('Draft my campaign');fireEvent.click(button);fireEvent.click(button);
 await screen.findByRole('alert');expect(m.generate).toHaveBeenCalledOnce();expect(screen.getByLabelText('What fits your week?')).toHaveValue('Tuesday and Thursday, 30 minutes');fireEvent.click(button);await screen.findByText('Save reviewed plan');expect(m.generate).toHaveBeenCalledTimes(2);
});
it('can skip without generating a plan or saving any campaign',()=>{
 const close=vi.fn();render(<QuickTutorialCampaign onClose={close} onCreated={vi.fn()}/>);fireEvent.click(screen.getByText('Do this later'));expect(close).toHaveBeenCalledOnce();expect(m.generate).not.toHaveBeenCalled();expect(m.create).not.toHaveBeenCalled();
});
