import {act,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {MemoryRouter,useNavigate,useLocation} from 'react-router-dom';
import {beforeEach,it,expect,vi} from 'vitest';
import {FirstDayTutorialLayer} from './FirstDayTutorialLayer';
const m=vi.hoisted(()=>({userId:'u1',profile:null as any,read:vi.fn(),write:vi.fn(),invalidate:vi.fn(),saveError:vi.fn()}));
vi.mock('./OnboardingCinematic',()=>({OnboardingCinematic:({onComplete}:any)=><button onClick={onComplete}>Skip intro</button>}));
vi.mock('./QuickTutorialCampaign',()=>({QuickTutorialCampaign:()=>null}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:m.userId}})}));
vi.mock('@/hooks/useProfile',()=>({useProfile:()=>({profile:m.profile,loading:false})}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>({invalidateQueries:m.invalidate})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({select:()=>({eq:()=>({single:m.read})}),update:(payload:unknown)=>({eq:()=>m.write(payload)})})}}));
vi.mock('@/features/storybook/EpisodeTutorial',()=>({EpisodeTutorial:({initialStep,onStepChange,onFinish,onCreateQuest,questSaved,onStartCheckIn,checkInSaved}:any)=><div>Lesson {initialStep}{checkInSaved&&<span>Check-in saved</span>}<button onClick={onStartCheckIn}>Start check-in</button>{questSaved&&<span>Quest saved</span>}<button onClick={onCreateQuest}>Create quest</button><button onClick={()=>onStepChange(2).catch(m.saveError)}>Advance</button><button onClick={()=>onFinish(false)}>Finish</button></div>}));
beforeEach(()=>{vi.clearAllMocks();m.userId='u1';localStorage.clear();m.profile={onboarding_completed:true,onboarding_data:{tutorial_experience:'first_day',guided_tutorial:{eligible:true,lesson:1,firstDayFlowVersion:2},storyCharacterDone:true}};m.read.mockResolvedValue({data:{onboarding_data:{...m.profile.onboarding_data,other_setting:'keep'}}});m.write.mockResolvedValue({error:null});m.invalidate.mockResolvedValue(undefined);});
it('resumes and merges fresh server data when a lesson changes',async()=>{render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);expect(screen.getByText('Lesson 1')).toBeInTheDocument();fireEvent.click(screen.getByText('Advance'));await waitFor(()=>expect(m.write).toHaveBeenCalled());expect(m.write.mock.calls[0][0].onboarding_data).toMatchObject({other_setting:'keep',storyCharacterDone:true,guided_tutorial:{lesson:2,completed:false}});});
it('replays without altering progress, XP, or account data',async()=>{m.profile.onboarding_data.guided_tutorial.completed=true;render(<MemoryRouter initialEntries={['/profile?tutorial=first-day']}><FirstDayTutorialLayer/></MemoryRouter>);expect(screen.getByText('Lesson 0')).toBeInTheDocument();fireEvent.click(screen.getByText('Finish'));await waitFor(()=>expect(screen.queryByText('Lesson 0')).not.toBeInTheDocument());expect(m.read).not.toHaveBeenCalled();expect(m.write).not.toHaveBeenCalled();});
it('does not reopen completed onboarding automatically',()=>{m.profile.onboarding_data.guided_tutorial.completed=true;render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);expect(screen.queryByText('Finish')).not.toBeInTheDocument();});
it('records a real walkthrough closeout without fake evolution or campaign rewards',async()=>{render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);fireEvent.click(screen.getByText('Finish'));await waitFor(()=>expect(m.write).toHaveBeenCalled());expect(m.write.mock.calls[0][0].onboarding_data.guided_tutorial).toMatchObject({experience:'first_day',completed:true,dismissed:false,xpAwardedSteps:[],milestonesCompleted:[]});});

it('restarts an unfinished older tour at the new introduction',()=>{m.profile.onboarding_data.guided_tutorial.firstDayFlowVersion=undefined;render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);fireEvent.click(screen.getByText('Skip intro'));expect(screen.getByText('Lesson 0')).toBeInTheDocument();});

it('hides the guide for quest editing and accepts only its own successful save',async()=>{
 m.profile.onboarding_data.guided_tutorial.lesson=3;
 render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 fireEvent.click(screen.getByText('Create quest'));
 expect(screen.queryByText('Lesson 3')).not.toBeInTheDocument();
 window.dispatchEvent(new CustomEvent('cosmiq:first-day-quest-result',{detail:{requestId:'unrelated',saved:true}}));
 expect(screen.queryByText('Quest saved')).not.toBeInTheDocument();expect(m.write).not.toHaveBeenCalled();
});

it.each([true,false])('returns from the matching quest composer with saved=%s',async(saved)=>{
 const uuid=vi.spyOn(crypto,'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001');
 m.profile.onboarding_data.guided_tutorial.lesson=3;
 render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 fireEvent.click(screen.getByText('Create quest'));
 act(()=>window.dispatchEvent(new CustomEvent('cosmiq:first-day-quest-result',{detail:{requestId:'00000000-0000-4000-8000-000000000001',saved}})));
 expect(screen.getByText('Lesson 3')).toBeInTheDocument();
 expect(!!screen.queryByText('Quest saved')).toBe(saved);expect(m.write).not.toHaveBeenCalled();uuid.mockRestore();
});


it('starts a newly signed-in account at its own tutorial checkpoint',async()=>{
 const view=render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 fireEvent.click(screen.getByText('Advance'));
 await waitFor(()=>expect(screen.getByText('Lesson 2')).toBeInTheDocument());
 m.userId='fresh-user';
 m.profile={onboarding_completed:true,onboarding_data:{tutorial_experience:'first_day',guided_tutorial:{eligible:true,lesson:0,firstDayFlowVersion:2}}};
 view.rerender(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 expect(screen.getByText('Skip intro')).toBeInTheDocument();
 fireEvent.click(screen.getByText('Skip intro'));
 expect(screen.getByText('Lesson 0')).toBeInTheDocument();
 expect(screen.queryByText('Lesson 2')).not.toBeInTheDocument();
});

it('starts a replay from the introduction after advancing the initial tour',async()=>{
 function ReplayLink(){const navigate=useNavigate();return <button onClick={()=>navigate('/profile?tutorial=first-day')}>Replay tour</button>}
 render(<MemoryRouter><ReplayLink/><FirstDayTutorialLayer/></MemoryRouter>);
 fireEvent.click(screen.getByText('Advance'));
 await waitFor(()=>expect(screen.getByText('Lesson 2')).toBeInTheDocument());
 fireEvent.click(screen.getByText('Replay tour'));
 expect(screen.getByText('Lesson 0')).toBeInTheDocument();
});


it("ignores a previous account's late lesson save when routing the new session",async()=>{
 let finishWrite!:(value:{error:null})=>void;
 m.write.mockImplementationOnce(()=>new Promise(resolve=>{finishWrite=resolve;}));
 function Route(){const location=useLocation();return <span data-testid="route">{location.pathname}</span>}
 const content=<MemoryRouter><Route/><FirstDayTutorialLayer/></MemoryRouter>;
 const view=render(content);
 fireEvent.click(screen.getByText('Advance'));
 await waitFor(()=>expect(m.write).toHaveBeenCalledOnce());
 m.userId='new-session';
 m.profile={onboarding_completed:true,onboarding_data:{tutorial_experience:'first_day',guided_tutorial:{eligible:true,lesson:3,firstDayFlowVersion:2}}};
 view.rerender(<MemoryRouter><Route/><FirstDayTutorialLayer/></MemoryRouter>);
 await waitFor(()=>expect(screen.getByTestId('route')).toHaveTextContent('/journeys'));
 await act(async()=>{finishWrite({error:null});});
 expect(screen.getByTestId('route')).toHaveTextContent('/journeys');
 expect(screen.getByText('Lesson 3')).toBeInTheDocument();
});

it('hides the tutorial during check-in and returns only after a saved event',()=>{
 render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 fireEvent.click(screen.getByText('Start check-in'));
 expect(screen.queryByText('Lesson 1')).not.toBeInTheDocument();expect(screen.getByText('Back to tour')).toBeInTheDocument();expect(m.write).not.toHaveBeenCalled();
 act(()=>window.dispatchEvent(new CustomEvent('morning-checkin-completed')));
 expect(screen.getByText('Lesson 1')).toBeInTheDocument();expect(screen.getByText('Check-in saved')).toBeInTheDocument();expect(m.write).not.toHaveBeenCalled();
});
it('allows returning from an unfinished check-in without faking a save',()=>{
 render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);fireEvent.click(screen.getByText('Start check-in'));fireEvent.click(screen.getByText('Back to tour'));
 expect(screen.getByText('Lesson 1')).toBeInTheDocument();expect(screen.queryByText('Check-in saved')).not.toBeInTheDocument();
 act(()=>window.dispatchEvent(new CustomEvent('morning-checkin-completed')));
 expect(screen.queryByText('Check-in saved')).not.toBeInTheDocument();
});
it('recognizes an already saved check-in without saving it again',()=>{
 const target=document.createElement('div');target.dataset.tour='morning-checkin';target.dataset.completed='true';target.scrollIntoView=vi.fn();target.getBoundingClientRect=()=>({height:100} as DOMRect);document.body.appendChild(target);
 try{render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);fireEvent.click(screen.getByText('Start check-in'));fireEvent.click(screen.getByText('Back to tour'));expect(screen.getByText('Check-in saved')).toBeInTheDocument();expect(m.write).not.toHaveBeenCalled();}finally{target.remove();}
});


it('retries a stalled lesson checkpoint read without applying its late stale result',async()=>{
 vi.useFakeTimers();
 let finishRead!:(value:unknown)=>void;
 m.read.mockImplementationOnce(()=>new Promise(resolve=>{finishRead=resolve;}));
 const view=render(<MemoryRouter><FirstDayTutorialLayer/></MemoryRouter>);
 try {
  fireEvent.click(screen.getByText('Advance'));
  await act(async()=>{await vi.advanceTimersByTimeAsync(10_001);});
  expect(m.saveError).toHaveBeenCalledOnce();
  expect(m.write).not.toHaveBeenCalled();
  expect(screen.getByText('Lesson 1')).toBeInTheDocument();
  await act(async()=>{fireEvent.click(screen.getByText('Advance'));});
  expect(screen.getByText('Lesson 2')).toBeInTheDocument();
  expect(m.write).toHaveBeenCalledOnce();
  await act(async()=>{finishRead({data:{onboarding_data:{other_setting:'stale'}},error:null});});
  expect(m.write).toHaveBeenCalledOnce();
  expect(m.write.mock.calls[0][0].onboarding_data.other_setting).toBe('keep');
 }finally{view.unmount();vi.useRealTimers();}
});
