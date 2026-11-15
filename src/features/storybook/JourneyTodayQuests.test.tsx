import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, vi, beforeEach, afterEach } from 'vitest';
import { JourneyTodayQuests } from './JourneyTodayQuests';
import type { DailyTask } from '@/hooks/useTasksQuery';
const mocks = vi.hoisted(() => ({ tasks: [] as DailyTask[], blocks: [] as any[], toggle: vi.fn(), navigate: vi.fn() }));
vi.mock('react-router-dom', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('./useStorybook', () => ({ useStorybook: () => ({ data: { preferences: { timezone: 'America/Los_Angeles' } } }) }));
vi.mock('@/hooks/useTasksQuery', () => ({ useTasksQuery: () => ({ tasks: mocks.tasks }) }));
vi.mock('@/hooks/useTaskMutations', () => ({ useTaskMutations: () => ({ toggleTaskAsync: mocks.toggle, isToggling: false }) }));
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date('2026-10-27T19:00:00')); vi.clearAllMocks();
  mocks.toggle.mockResolvedValue({});mocks.blocks=[];
  mocks.tasks = [{id:'q1',task_text:'Walk Dog',task_date:'2026-10-27',scheduled_time:'19:00',estimated_duration:20,xp_reward:10,completed:false},
    {id:'q2',task_text:'Read',task_date:'2026-10-27',scheduled_time:'08:00',completed:true,xp_reward:10},
    {id:'tomorrow',task_text:'Tomorrow',task_date:'2026-10-28'},
    {id:'inbox',task_text:'Inbox item',task_date:'2026-10-27',excluded_from_planner_at:'2026-10-27T01:00:00Z'}] as DailyTask[];
});
afterEach(() => vi.useRealTimers());
describe('Journey today checklist', () => {
  it('uses the Agenda-local day, keeps completed quests, and excludes other days and inbox', () => {
    render(<JourneyTodayQuests/>);
    expect(screen.getAllByRole('checkbox').map(e=>e.getAttribute('aria-label'))).toEqual(['Read','Walk Dog']);
    expect(screen.getByRole('checkbox',{name:'Read'})).toHaveAttribute('aria-checked','true');
    expect(screen.queryByText('Tomorrow')).not.toBeInTheDocument();
    expect(screen.queryByText('Inbox item')).not.toBeInTheDocument();
  });
  it('completes and undoes through the existing Agenda mutation with the same quest identity', async () => {
    render(<JourneyTodayQuests/>);
    fireEvent.click(screen.getByRole('checkbox',{name:'Walk Dog'}));
    await waitFor(()=>expect(mocks.toggle).toHaveBeenCalledWith({taskId:'q1',completed:true,xpReward:10,forceUndo:false}));
    await waitFor(()=>expect(screen.getByRole('checkbox',{name:'Read'})).not.toBeDisabled());
    fireEvent.click(screen.getByRole('checkbox',{name:'Read'}));
    await waitFor(()=>expect(mocks.toggle).toHaveBeenCalledWith({taskId:'q2',completed:false,xpReward:10,forceUndo:true}));
  });
  it('surfaces failure without claiming completion', async () => {
    mocks.toggle.mockRejectedValue(new Error('offline'));
    render(<JourneyTodayQuests/>); fireEvent.click(screen.getByRole('checkbox',{name:'Walk Dog'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('could not be updated');
    expect(screen.getByRole('checkbox',{name:'Walk Dog'})).toHaveAttribute('aria-checked','false');
  });
  it('opens Planner for today instead of tomorrow', () => {
    render(<JourneyTodayQuests/>); fireEvent.click(screen.getByRole('button',{name:'Plan today'}));
    expect(mocks.navigate).toHaveBeenCalledWith('/journeys',expect.objectContaining({state:{companionPlannerLaunchIntent:expect.objectContaining({selectedDate:'2026-10-27',target:'planner'})}}));
  });
});

it('shows split classes as ordinary quest checkboxes with their own identity', async () => {
 mocks.tasks = [{ id:'class1',task_text:'Biology',task_date:'2026-10-27',scheduled_time:'08:00',estimated_duration:180,completed:false,xp_reward:10 },
 { id:'class2',task_text:'Chemistry',task_date:'2026-10-27',scheduled_time:'14:00',estimated_duration:120,completed:false,xp_reward:10 }] as DailyTask[];
 render(<JourneyTodayQuests/>);
 fireEvent.click(screen.getByRole('checkbox',{name:'Biology'}));
 await waitFor(()=>expect(mocks.toggle).toHaveBeenCalledWith({ taskId:'class1',completed:true,xpReward:10,forceUndo:false }));
 expect(screen.getByRole('checkbox',{name:'Chemistry'})).toHaveAttribute('aria-checked','false');
});
