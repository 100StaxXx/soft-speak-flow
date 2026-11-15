import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ acquire: vi.fn(), release: vi.fn(), muted: false, settings: { enabled: true, volume: 0.28 }, setSettings: vi.fn(), setMuted: vi.fn() }));
vi.mock('@/services/music/soundtrack', () => ({ CINEMATIC_FINISHED_EVENT: 'cinematic-finished-test', soundtrack: {
  acquire: state.acquire, subscribe: () => () => {}, getSnapshot: () => state.settings, setSettings: state.setSettings,
} }));
vi.mock('@/utils/globalAudio', () => ({ globalAudio: { getMuted: () => state.muted, subscribe: () => () => {}, setMuted: state.setMuted } }));
import { AppSoundtrack, OnboardingMusic } from './Soundtrack';
const progress = { tutorial_experience: 'first_day', guided_tutorial: { eligible: true, firstDayFlowVersion: 2, lesson: 0 } };
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); state.acquire.mockReturnValue(state.release); state.muted = false; state.settings = { enabled: true, volume: 0.28 }; });
afterEach(cleanup);
it('waits for the awakening and starts immediately when it completes', () => {
  render(<AppSoundtrack userId="fresh" completed data={progress} enabled />); expect(state.acquire).not.toHaveBeenCalled();
  act(() => { localStorage.setItem('cosmiq:welcome-cinema:v1:fresh:awakening', 'seen'); window.dispatchEvent(new Event('cinematic-finished-test')); });
  expect(state.acquire).toHaveBeenCalledOnce();
});
it('keeps the same lease across tab/profile refreshes', () => {
  const { rerender } = render(<AppSoundtrack userId="returning" completed data={{}} enabled />);
  rerender(<AppSoundtrack userId="returning" completed data={{ somePreference: true }} enabled />);
  expect(state.acquire).toHaveBeenCalledExactlyOnceWith('app'); expect(state.release).not.toHaveBeenCalled();
});
it('stops on logout and does not grant a fresh account an old account’s bridge completion', () => {
  const { rerender } = render(<AppSoundtrack userId="old" completed data={{}} enabled />);
  rerender(<AppSoundtrack completed={false} data={{}} enabled />); expect(state.release).toHaveBeenCalledOnce();
  rerender(<AppSoundtrack userId="fresh" completed data={progress} enabled />); expect(state.acquire).toHaveBeenCalledOnce();
});
it('resumes music for later tutorial lessons and completed tutorials', () => {
  const { rerender } = render(<AppSoundtrack userId="fresh" completed data={{ ...progress, guided_tutorial: { ...progress.guided_tutorial, lesson: 2 } }} enabled />);
  expect(state.acquire).toHaveBeenCalledOnce();
  rerender(<AppSoundtrack userId="fresh" completed data={{ ...progress, guided_tutorial: { ...progress.guided_tutorial, completed: true } }} enabled />);
  expect(state.acquire).toHaveBeenCalledOnce();
});
it('does not start app music before onboarding or on auth routes', () => {
  const { rerender } = render(<AppSoundtrack userId="fresh" completed={false} data={{}} enabled />);
  rerender(<AppSoundtrack userId="fresh" completed data={{}} enabled={false} />); expect(state.acquire).not.toHaveBeenCalled();
});
it('shows a small music control after the invitation only', () => {
  const { rerender } = render(<OnboardingMusic enabled={false} />); expect(screen.queryByRole('button')).toBeNull();
  rerender(<OnboardingMusic enabled />); fireEvent.click(screen.getByRole('button', { name: 'Mute music' }));
  expect(state.setSettings).toHaveBeenCalledWith({ enabled: false });
});
it('an explicit Play music restores sound after an earlier global mute', () => {
  state.muted = true; render(<OnboardingMusic enabled />); fireEvent.click(screen.getByRole('button', { name: 'Play music' }));
  expect(state.setMuted).toHaveBeenCalledWith(false); expect(state.setSettings).toHaveBeenCalledWith({ enabled: true });
});
