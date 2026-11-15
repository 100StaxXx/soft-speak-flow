import {render,screen} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {GoalNextStep} from './GoalNextStep';
import type {Milestone} from '@/hooks/useMilestones';
vi.mock('@/hooks/useLocalDay',()=>({useLocalDay:()=> '2026-10-20'}));
const milestone:Milestone={id:'one',epic_id:'epic',user_id:'user',title:'Checkpoint 1',description:null,milestone_percent:100/6,completed_at:null,target_date:'2026-10-31',phase_name:null,phase_order:0,is_postcard_milestone:true,chapter_number:1,is_surfaced:false,surfaced_at:null};
describe('next milestone summary',()=>{
 it('keeps the summary readable independently of the campaign theme and upgrades generic titles',()=>{
  render(<GoalNextStep milestones={[milestone]} rituals={[]} completions={[]} historyReady/>);
  expect(screen.getByRole('region',{name:'Your next step'})).toHaveClass('bg-slate-900','text-slate-100');
  expect(screen.getByRole('heading',{name:'First Steps'})).toBeInTheDocument();
  expect(screen.getByText('Target Oct 31, 2026')).toHaveClass('text-slate-300');
  expect(screen.getByText(/Open Milestones/)).toHaveClass('text-slate-300');
 });
 it('retains real outcomes and completion state',()=>{
  const view=render(<GoalNextStep milestones={[{...milestone,title:'Run 5K without stopping'}]} rituals={[]} completions={[]} historyReady/>);
  expect(screen.getByRole('heading',{name:'Run 5K without stopping'})).toBeInTheDocument();
  view.rerender(<GoalNextStep milestones={[{...milestone,completed_at:'2026-10-20'}]} rituals={[]} completions={[]} historyReady/>);
  expect(screen.getByText('Milestones achieved')).toBeInTheDocument();
 });
});
