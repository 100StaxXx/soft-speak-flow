import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { milestoneCelebrations as store } from '@/lib/milestoneCelebrations';
const state = vi.hoisted(() => ({ user: { id: 'u' } as { id: string } | null, evolution: false, play: vi.fn(() => vi.fn()) }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock('@/contexts/CelebrationContext', () => ({ useCelebration: () => ({ isEvolutionInProgress: state.evolution }) }));
vi.mock('@/utils/milestoneSound', () => ({ playMilestoneSound: state.play }));
vi.mock('@/services/levelRecap', () => ({ loadLevelRecap: vi.fn() }));
import { loadLevelRecap } from '@/services/levelRecap';
import { GlobalMilestoneCelebration, MilestoneCelebrationView } from './MilestoneCelebration';
let sequence = 0;
const enqueue = () => act(() => store.enqueue({ id: `test-${++sequence}`, userId: 'u', kind: 'level', level: 8, previousLevel: 7, title: 'Level 8', description: 'Frostwing is growing with you.' }));
beforeEach(() => { state.user = { id: 'u' }; state.evolution = false; store.retainUser(undefined); state.play.mockClear(); });
afterEach(() => { cleanup(); store.retainUser(undefined); });
describe('milestone presentation', () => {
  it('reveals the confirmed level, keeps it visible until acknowledged, then dismisses', async () => {
    render(<GlobalMilestoneCelebration />); enqueue();
    expect(await screen.findByRole('heading', { name: 'Level 8' })).toBeInTheDocument();
    expect(screen.getByText('Frostwing is growing with you.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Onward/ }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
  it('waits for another dialog to close', async () => {
    const blocker = document.createElement('div'); blocker.setAttribute('role', 'dialog'); document.body.append(blocker);
    render(<GlobalMilestoneCelebration />); enqueue();
    expect(screen.queryByRole('heading', { name: 'Level 8' })).not.toBeInTheDocument();
    act(() => blocker.remove());
    expect(await screen.findByRole('heading', { name: 'Level 8' })).toBeInTheDocument();
  });
  it('waits for evolution and clears pending celebrations on sign out', async () => {
    state.evolution = true;
    const view = render(<GlobalMilestoneCelebration />); enqueue();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    state.evolution = false; view.rerender(<GlobalMilestoneCelebration />);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    state.user = null; view.rerender(<GlobalMilestoneCelebration />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(store.getSnapshot()).toHaveLength(0);
  });
  it('does not interrupt typing', async () => {
    const input = document.createElement('textarea'); document.body.append(input); input.focus();
    render(<GlobalMilestoneCelebration />); enqueue();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    act(() => { input.blur(); input.remove(); });
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });
});

const recapEvent = { id: 'recap', userId: 'u', kind: 'level' as const, level: 8, previousLevel: 7, title: 'Level 8', description: 'Growing together.' };
it('flips to aggregate results and back without replaying the sound', async () => {
 render(<MilestoneCelebrationView event={{...recapEvent,recap:{xp:164,stats:[{label:'Quests',value:8}]}}} onClose={vi.fn()} />);
 await waitFor(() => expect(state.play).toHaveBeenCalledTimes(1));
 fireEvent.click(screen.getByRole('button',{name:'View recap'}));
 expect(screen.getByRole('heading',{name:'Level 7 clear'})).toBeInTheDocument();
 expect(screen.getByText('+164')).toBeInTheDocument();
 expect(screen.getByText('Quests')).toBeInTheDocument();
 expect(screen.queryByRole('heading',{name:'Level 8'})).not.toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Back to celebration'}));
 expect(screen.getByRole('heading',{name:'Level 8'})).toBeInTheDocument();
 expect(state.play).toHaveBeenCalledTimes(1);
});
it('loads the recap only on request and lets a failed read be retried', async () => {
 vi.mocked(loadLevelRecap).mockReset().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({xp:40,stats:[]});
 render(<MilestoneCelebrationView event={{...recapEvent,recapReference:{companionId:'c',idempotencyKey:'finish',startXp:100}}} onClose={vi.fn()} />);
 expect(loadLevelRecap).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'View recap'}));
 expect(await screen.findByText('Recap unavailable.')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Try again'}));
 expect(await screen.findByText('+40')).toBeInTheDocument();
});
it('cancels pending recap reads when closed', () => {
 vi.mocked(loadLevelRecap).mockReset().mockImplementation(()=>new Promise(()=>{}));
 const view=render(<MilestoneCelebrationView event={{...recapEvent,recapReference:{companionId:'c',idempotencyKey:'finish',startXp:100}}} onClose={vi.fn()} />);
 fireEvent.click(screen.getByRole('button',{name:'View recap'}));
 const signal=vi.mocked(loadLevelRecap).mock.calls[0][2];
 view.unmount();
 expect(signal.aborted).toBe(true);
});
