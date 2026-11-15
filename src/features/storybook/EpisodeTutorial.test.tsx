import {fireEvent,render,screen,waitFor} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {EpisodeTutorial,FIRST_DAY_LESSONS} from './EpisodeTutorial';
vi.mock('@/hooks/useMentorPersonality',()=>({useMentorPersonality:()=>({name:'Sage',slug:'sage',primary_color:'#77cddd'})}));
vi.mock('@/hooks/usePostOnboardingMentorGuidance',()=>({usePostOnboardingMentorGuidance:()=>({isActive:false})}));
vi.mock('@/components/MentorAvatar',()=>({MentorAvatar:()=>null}));
describe('Mentor-led introduction',()=>{
 it('finishes all eight stops without requiring a campaign or hatch',async()=>{
  const finish=vi.fn(),step=vi.fn().mockResolvedValue(undefined);render(<EpisodeTutorial onFinish={finish} onStepChange={step}/>);
  expect(screen.getByText(/A welcome from your Guide/)).toBeInTheDocument();
  for(const title of FIRST_DAY_LESSONS.slice(1).map(lesson=>lesson.title)){fireEvent.click(screen.getByRole('button',{name:/Next|Do this later/}));await screen.findByText(new RegExp(title));}
  expect(screen.queryByRole('button',{name:/Try the Smart Planner|Preview a sample/})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Let’s explore'}));await waitFor(()=>expect(finish).toHaveBeenCalledWith(false));expect(step.mock.calls.map(c=>c[0])).toEqual([1,2,3,4,5,6,7]);
 });
 it('holds its lesson when saving fails',async()=>{render(<EpisodeTutorial initialStep={2} onStepChange={vi.fn().mockRejectedValue(new Error('offline'))} onFinish={vi.fn()}/>);fireEvent.click(screen.getByRole('button',{name:/Next|Do this later/}));await screen.findByRole('alert');expect(screen.getByText(/A message for your day/)).toBeInTheDocument();});
 it('skips without inventing completion events',async()=>{const finish=vi.fn();render(<EpisodeTutorial onFinish={finish}/>);fireEvent.click(screen.getByRole('button',{name:'Skip walkthrough'}));await waitFor(()=>expect(finish).toHaveBeenCalledWith(true));});
 it('keeps descriptions short',()=>{expect(FIRST_DAY_LESSONS).toHaveLength(8);for(const lesson of FIRST_DAY_LESSONS)expect(lesson.body.length).toBeLessThan(300);});
});

it('offers the real quest composer in Agenda without saving or advancing automatically',()=>{
 const create=vi.fn(),step=vi.fn();const {rerender}=render(<EpisodeTutorial initialStep={3} onCreateQuest={create} onStepChange={step} onFinish={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Add my first quest'}));expect(create).toHaveBeenCalledOnce();expect(step).not.toHaveBeenCalled();
 rerender(<EpisodeTutorial initialStep={3} questSaved onCreateQuest={create} onStepChange={step} onFinish={vi.fn()}/>);
 expect(screen.queryByRole('button',{name:'Add my first quest'})).not.toBeInTheDocument();expect(screen.getByRole('status')).toHaveTextContent('Your quest is in your Agenda');expect(screen.getByRole('button',{name:'Continue'})).toBeInTheDocument();
});

it('tucks the script away without completing or changing the tour',()=>{
 const step=vi.fn(),finish=vi.fn();render(<EpisodeTutorial onStepChange={step} onFinish={finish}/>);
 fireEvent.click(screen.getByRole('button',{name:'See page'}));
 expect(screen.queryByText(/I’ll help you plan/)).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Show guide'}));
 expect(screen.getByText(/I’ll help you plan/)).toBeInTheDocument();expect(step).not.toHaveBeenCalled();expect(finish).not.toHaveBeenCalled();
});
it('hands off to the real check-in without marking it complete',()=>{
 const start=vi.fn(),step=vi.fn();const {rerender}=render(<EpisodeTutorial initialStep={1} onStartCheckIn={start} onStepChange={step} onFinish={vi.fn()}/>);
 fireEvent.click(screen.getByRole('button',{name:'Do my check-in'}));expect(start).toHaveBeenCalledOnce();expect(step).not.toHaveBeenCalled();expect(screen.queryByRole('status')).not.toBeInTheDocument();
 rerender(<EpisodeTutorial initialStep={1} checkInSaved onStartCheckIn={start} onFinish={vi.fn()}/>);
 expect(screen.getByRole('status')).toHaveTextContent('Your check-in is saved.');expect(screen.queryByRole('button',{name:'Do my check-in'})).not.toBeInTheDocument();
});


it.each([
 {step:1, flag:'checkInSaved', instruction:'Try your check-in now.', saved:'Your check-in is saved.'},
 {step:3, flag:'questSaved', instruction:'Add one small quest', saved:'Your quest is in your Agenda.'},
 {step:5, flag:'campaignSaved', instruction:'Pick a goal and days that fit', saved:'Your campaign is saved.'},
])('replaces instructions only after the action at step $step is saved', async ({step,flag,instruction,saved})=>{
 const advance=vi.fn().mockResolvedValue(undefined);
 const props={initialStep:step,onFinish:vi.fn(),onStepChange:advance,onStartCheckIn:vi.fn(),onCreateQuest:vi.fn(),onCreateCampaign:vi.fn()};
 const view=render(<EpisodeTutorial {...props}/>);
 expect(screen.getByText(new RegExp(instruction))).toBeInTheDocument();
 expect(screen.queryByRole('status')).not.toBeInTheDocument();
 view.rerender(<EpisodeTutorial {...props} {...{[flag]:true}}/>);
 expect(screen.queryByText(new RegExp(instruction))).not.toBeInTheDocument();
 expect(screen.getByRole('status')).toHaveTextContent(saved);
 expect(advance).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Continue'}));
 await waitFor(()=>expect(advance).toHaveBeenCalledWith(step+1));
 expect(screen.queryByRole('status')).not.toBeInTheDocument();
});
