vi.mock('../hooks/useFocusQuest', () => ({ useFocusQuest: (...args: unknown[]) => mocks.quest(...args) }));
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({
  quest: vi.fn(), completeQuest: vi.fn(), setType: vi.fn(), hook: vi.fn(), start: vi.fn(), pause: vi.fn(), resume: vi.fn(), retry: vi.fn(), retryLoad: vi.fn(),
}));
vi.mock('../hooks/useFocusSession', () => ({ useFocusSession: (...args: unknown[]) => mocks.hook(...args) }));
import { FocusTimer } from './FocusTimer';
const value = (overrides: Record<string, unknown> = {}) => ({
  timerState: { timeRemaining: 0, totalTime: 1500, isRunning: true, isPaused: false, isCooldown: false, distractionsCount: 0 },
  setSessionType: mocks.setType, startSession: mocks.start, pauseSession: mocks.pause, resumeSession: mocks.resume,
  retryCompletion: mocks.retry, retryLoad: mocks.retryLoad, cancelSession: vi.fn(), logDistraction: vi.fn(), skipCooldown: vi.fn(),
  isLoading: false, isSaving: false, completionError: null, loadError: null,
  stats: { sessionsUntilCap: 3, totalFocusMinutes: 25, completedToday: 1, totalXPToday: 7 }, ...overrides,
});
describe('focus save/recovery controls', () => {
  beforeEach(() => { vi.clearAllMocks(); mocks.quest.mockReturnValue({data:null,isLoading:false,isError:false,complete:mocks.completeQuest}); mocks.hook.mockReturnValue(value()); });
  afterEach(cleanup);
  it('passes the quest and chosen duration into a new focus session', () => {
    mocks.quest.mockReturnValue({data:{id:'reading',task_text:'Read a chapter',completed:false},isLoading:false,isError:false});
    mocks.hook.mockReturnValue(value({timerState:{isRunning:false,isCooldown:false,timeRemaining:1500,totalTime:1500}}));
    render(<FocusTimer taskId="reading"/>);
    fireEvent.change(screen.getByRole('combobox',{name:'Focus minutes'}),{target:{value:'15'}});
    fireEvent.click(screen.getByRole('button',{name:'Start Focus'}));
    expect(mocks.start).toHaveBeenCalledWith('reading','custom',15);
  });
  it('uses the recovered session quest instead of a newly requested quest', () => {
    mocks.hook.mockReturnValue(value({currentSession:{task_id:'existing'}}));
    render(<FocusTimer taskId="new-quest" taskName="Wrong title"/>);
    expect(mocks.quest).toHaveBeenLastCalledWith('existing');
    expect(screen.queryByText('Wrong title')).not.toBeInTheDocument();
  });
  it('offers saving retry and prevents cancelling completed-but-unsaved focus', () => {
    mocks.hook.mockReturnValue(value({ completionError: 'Your focus needs saving.' }));
    render(<FocusTimer />);
    expect(screen.getByRole('alert')).toHaveTextContent('Your focus needs saving.');
    expect(screen.getByRole('button', { name: 'Cancel focus' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Retry saving' }));
    expect(mocks.retry).toHaveBeenCalledOnce();
  });
  it('keeps a compact recovery error actionable and accessible', () => {
    mocks.hook.mockReturnValue(value({ loadError: 'Could not recover focus.' }));
    render(<FocusTimer compact />);
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading' }));
    expect(mocks.retryLoad).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert')).toHaveTextContent('Could not recover focus.');
  });
  it('exposes a saving state and disables timer changes', () => {
    mocks.hook.mockReturnValue(value({ isSaving: true }));
    render(<FocusTimer compact />);
    expect(screen.getByRole('status')).toHaveTextContent('Saving');
    expect(screen.getByRole('button', { name: 'Pause focus' })).toBeDisabled();
  });
});

it('saves focused time without automatically completing the quest and can switch to a new quest afterward', async () => {
  mocks.quest.mockReturnValue({data:{id:'reading',task_text:'Read a chapter',completed:false},isLoading:false,isError:false,complete:mocks.completeQuest});
  mocks.hook.mockReturnValue(value({ownerId:'owner',timerState:{isRunning:false,isCooldown:false,timeRemaining:1500,totalTime:1500}}));
  const view=render(<FocusTimer taskId="reading"/>);
  act(()=>mocks.hook.mock.calls.at(-1)![0].onSessionCompleted({id:'session',task_id:'reading',actual_duration:25,planned_duration:25}));
  expect(screen.getByRole('button',{name:'Complete quest'})).toBeInTheDocument();
  expect(mocks.completeQuest).not.toHaveBeenCalled();
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Complete quest'})));
  expect(mocks.completeQuest).toHaveBeenCalledOnce();
  view.rerender(<FocusTimer taskId="study"/>);
  expect(mocks.quest).toHaveBeenLastCalledWith('study');
  expect(screen.queryByRole('button',{name:'Complete quest'})).not.toBeInTheDocument();
});
