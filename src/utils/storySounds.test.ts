import { beforeEach, afterEach, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ muted: false, recording: false, listeners: new Set<() => void>(), context: null as unknown as AudioContext }));
vi.mock('./globalAudio', () => ({ globalAudio: { getMuted: () => state.muted, subscribe: (fn: () => void) => { state.listeners.add(fn); return () => state.listeners.delete(fn); } } }));
vi.mock('./iosAudio', () => ({ getSharedAudioContext: () => state.context, resumeAudioContext: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/services/voiceCaptureActivity', () => ({ isVoiceCaptureActive: () => state.recording, VOICE_CAPTURE_ACTIVITY: 'test-recording' }));
const parameter = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() });
const node = () => ({ connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), gain: parameter(), frequency: parameter(), Q: parameter() });
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers(); localStorage.clear(); state.muted = false; state.recording = false; state.listeners.clear();
  state.context = { state: 'running', currentTime: 0, sampleRate: 24000, destination: {}, createGain: vi.fn(node), createOscillator: vi.fn(node), createBufferSource: vi.fn(node), createBiquadFilter: vi.fn(node), createBuffer: vi.fn((_channels, length) => ({ getChannelData: () => new Float32Array(length) })) } as unknown as AudioContext;
});
afterEach(() => { vi.runAllTimers(); vi.useRealTimers(); });
it('plays a paper opening and a quiet shimmer then disconnects', async () => {
 const { playStorySound } = await import('./storySounds'); await playStorySound('open');
 expect(state.context.createBufferSource).toHaveBeenCalledOnce(); expect(state.context.createOscillator).toHaveBeenCalledTimes(2);
 vi.runAllTimers(); expect(state.listeners.size).toBe(0);
});
it('page turning uses paper without stacking a chime or rapid double taps', async () => {
 const { playStorySound } = await import('./storySounds'); await playStorySound('page'); await playStorySound('page');
 expect(state.context.createBufferSource).toHaveBeenCalledOnce(); expect(state.context.createOscillator).not.toHaveBeenCalled();
});
it('honors both mute controls, recording and zero effects volume', async () => {
 const { playStorySound } = await import('./storySounds');
 state.muted=true; await playStorySound('open'); state.muted=false;
 localStorage.setItem('sound_muted','true'); await playStorySound('open'); localStorage.removeItem('sound_muted');
 state.recording=true; await playStorySound('open'); state.recording=false;
 localStorage.setItem('sound_volume','0'); await playStorySound('campaign');
 expect(state.context.createGain).not.toHaveBeenCalled();
});
it('stops the current cue when global mute or recording starts', async () => {
 const { playStorySound } = await import('./storySounds'); await playStorySound('open');
 state.muted=true; state.listeners.forEach(fn=>fn()); expect(state.listeners.size).toBe(0);
 state.muted=false; Object.assign(state.context,{currentTime:2}); await playStorySound('finish');
 state.recording=true; window.dispatchEvent(new Event('test-recording')); expect(state.listeners.size).toBe(0);
});
it('audio failures resolve harmlessly', async () => {
 vi.mocked(state.context.createGain).mockImplementation(()=>{throw new Error('Audio unavailable');});
 const { playStorySound } = await import('./storySounds'); await expect(playStorySound('open')).resolves.toBeUndefined();
});
