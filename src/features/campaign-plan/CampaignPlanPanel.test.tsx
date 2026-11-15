import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {beforeEach,it,expect,vi} from 'vitest';
import {emptyCampaignPlan} from './model';
import {CampaignPlanPanel} from './CampaignPlanPanel';
const m=vi.hoisted(()=>({store:{date:'2026-10-28',plan:undefined as any,today:undefined as any,isLoading:false,isError:false,isSaving:false,save:vi.fn(),reflect:vi.fn(),refetch:vi.fn()},planner:vi.fn()}));
vi.mock('./useCampaignPlan',()=>({useCampaignPlan:()=>m.store}));
vi.mock('@/features/storybook/JourneyTodayQuests',()=>({JourneyTodayQuests:({epicId}:any)=><div>Quests for {epicId}</div>}));
vi.mock('@/components/journeys/JourneysCompanionPlannerModal',()=>({JourneysCompanionPlannerModal:(props:any)=>{m.planner(props);return null;}}));
beforeEach(()=>{vi.clearAllMocks();m.store.date="2026-10-28";m.store.plan=undefined;m.store.today=undefined;m.store.isError=false;m.store.save.mockResolvedValue(undefined);m.store.reflect.mockResolvedValue(undefined);});
it('saves a reading setup without making quests automatically',async()=>{render(<CampaignPlanPanel epicId="one" title="Read more"/>);fireEvent.click(screen.getByText('Refine my plan'));fireEvent.change(screen.getByLabelText('What are you working on?'),{target:{value:'reading'}});fireEvent.change(screen.getByLabelText('Book & author'),{target:{value:'My book'}});fireEvent.click(screen.getByText('Tue'));fireEvent.click(screen.getByText('Save plan'));await waitFor(()=>expect(m.store.save).toHaveBeenCalledWith(expect.objectContaining({kind:'reading',subject:'My book',days:[1]})));expect(m.planner.mock.calls.at(-1)?.[0].open).toBe(false);});
it('retains a draft when saving fails',async()=>{m.store.save.mockRejectedValue(Error('Try again'));render(<CampaignPlanPanel epicId="one" title="Read more"/>);fireEvent.click(screen.getByText('Refine my plan'));fireEvent.click(screen.getByText('Save plan'));expect(await screen.findByRole('alert')).toHaveTextContent('Try again');expect(screen.getByLabelText('What does success look like?')).toHaveValue('Read more');});
it('launches tomorrow planning with campaign identity',()=>{render(<CampaignPlanPanel epicId="one" title="Read more"/>);fireEvent.click(screen.getByText('Plan tomorrow’s next step'));expect(m.planner.mock.calls.at(-1)?.[0]).toMatchObject({open:true,launchIntent:{starterIntent:'goal_breakdown',message:expect.stringContaining('ID one')}});});
it('shows a saved check-in instead of asking twice',()=>{m.store.plan={...emptyCampaignPlan(),kind:'reading'};m.store.today={answer:'Page 84',skipped:false};render(<CampaignPlanPanel epicId="one" title="Read more"/>);expect(screen.getByText('Saved today: Page 84')).toBeInTheDocument();expect(screen.queryByLabelText('Campaign answer')).not.toBeInTheDocument();});
it('stores an absolute measurement with the answer and permits skipping',async()=>{m.store.plan={...emptyCampaignPlan(),kind:'reading',unit:'pages'};render(<CampaignPlanPanel epicId="one" title="Read more"/>);fireEvent.click(screen.getByText('Enjoying it'));fireEvent.change(screen.getByLabelText('Current pages · optional'),{target:{value:'84'}});fireEvent.click(screen.getByText('Save check-in'));await waitFor(()=>expect(m.store.reflect).toHaveBeenCalledWith({answer:expect.stringMatching(/\nEnjoying it$/),value:84,skip:false}));fireEvent.click(screen.getByText('Not today'));await waitFor(()=>expect(m.store.reflect).toHaveBeenLastCalledWith({answer:'Skipped',value:null,skip:true}));});

it('clears yesterday’s unsent measurement and answer when the daily check-in refreshes',()=>{
 m.store.plan={...emptyCampaignPlan(),unit:'pages'};const view=render(<CampaignPlanPanel epicId="one" title="Read more"/>);
 fireEvent.change(screen.getByLabelText('Campaign answer'),{target:{value:'Reached page 84'}});
 fireEvent.change(screen.getByLabelText('Current pages · optional'),{target:{value:'84'}});
 m.store.date='2026-10-29';view.rerender(<CampaignPlanPanel epicId="one" title="Read more"/>);
 expect(screen.getByLabelText('Campaign answer')).toHaveValue('');expect(screen.getByLabelText('Current pages · optional')).toHaveValue(null);
 expect(m.store.reflect).not.toHaveBeenCalled();
});
it('does not carry an edited plan into a different campaign',()=>{
 const view=render(<CampaignPlanPanel epicId="one" title="Read more"/>);fireEvent.click(screen.getByText('Refine my plan'));
 view.rerender(<CampaignPlanPanel epicId="two" title="Build an app"/>);
 expect(screen.queryByLabelText('What does success look like?')).not.toBeInTheDocument();expect(m.store.save).not.toHaveBeenCalled();
});
