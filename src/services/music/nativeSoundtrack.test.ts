import { describe, it, expect, vi, beforeEach } from 'vitest';
const state = vi.hoisted(() => ({ update: vi.fn() }));
vi.mock('@capacitor/core', () => ({ Capacitor: { getPlatform: () => 'ios', isPluginAvailable: () => true }, registerPlugin: () => state }));
import { NativeSoundtrackController } from './nativeSoundtrack';
const settle = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
const playing = { track: 'onboarding' as const, playing: true, volume: .55, fade: 2 };
beforeEach(() => { vi.restoreAllMocks(); state.update.mockReset().mockResolvedValue({ playing: true }); });
describe('native soundtrack bridge', () => {
  it('coalesces pending handoffs to the latest mute without overlapping calls', async () => {
    let finish!: (value: unknown) => void;
    state.update.mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
    const player = new NativeSoundtrackController(); player.update(playing);
    player.update({ ...playing, track: 'app' });
    player.update({ ...playing, track: 'app', playing: false, volume: 0 });
    expect(state.update).toHaveBeenCalledTimes(1);
    finish({ playing: true }); await settle();
    expect(state.update).toHaveBeenCalledTimes(2);
    expect(state.update).toHaveBeenLastCalledWith({ ...playing, track: 'app', playing: false, volume: 0 });
  });
  it('does not flood the bridge or restart fades on every sync', async () => {
    const now = vi.spyOn(Date, 'now').mockReturnValue(1000);
    const player = new NativeSoundtrackController(); player.update(playing); await settle();
    now.mockReturnValue(1250); player.update(playing); await settle(); expect(state.update).toHaveBeenCalledTimes(1);
    now.mockReturnValue(2001); player.update(playing); await settle(); expect(state.update).toHaveBeenCalledTimes(2);
  });
  it('can retry a native failure and surfaces it in diagnostics', async () => {
    state.update.mockRejectedValueOnce(new Error('interrupted'));
    const player = new NativeSoundtrackController(); player.update(playing); await settle();
    expect(player.state.error).toBeDefined();
    player.update(playing); await settle(); expect(player.state.playing).toBe(true);
  });
});
