import { beforeEach, afterEach, it, expect, vi } from 'vitest';
const state = vi.hoisted(() => ({ muted: false, recording: false, speech: false, intents: [] as any[] }));
vi.mock('./nativeSoundtrack', () => ({ hasNativeSoundtrack: () => true, NativeSoundtrackController: class {
  state = { playing: true }; update(intent: unknown) { state.intents.push(intent); }
} }));
vi.mock('@/utils/globalAudio', () => ({ globalAudio: { getMuted: () => state.muted, subscribe: () => () => {} } }));
vi.mock('@/utils/iosAudio', () => ({ getSharedAudioContext: () => { throw Error('Native bed must not use Web Audio'); }, iosAudioManager: { hasActiveAudio: () => state.speech } }));
vi.mock('@/services/voiceCaptureActivity', () => ({ isVoiceCaptureActive: () => state.recording, VOICE_CAPTURE_ACTIVITY: 'voice-native-test' }));
import { SoundtrackPlayer } from './soundtrack';
let player: SoundtrackPlayer; let releases: Array<() => void>;
const latest = () => state.intents.at(-1);
beforeEach(() => { localStorage.clear(); vi.useFakeTimers(); state.intents = []; state.muted = state.recording = state.speech = false; Object.defineProperty(document, 'hidden', { configurable: true, value: false }); player = new SoundtrackPlayer(); releases = []; });
afterEach(() => { releases.forEach(fn => fn()); vi.advanceTimersByTime(200); vi.clearAllTimers(); vi.useRealTimers(); });
it('hands the original app track to the tutorial and restores full volume after the cinematic and narration', () => {
  releases.push(player.acquire('onboarding'));
  const scene = player.cinematic('app'); expect(latest().volume).toBe(0);
  scene.blend(.5); expect(latest()).toMatchObject({ track: 'app', playing: true, volume: .14 });
  releases.push(player.acquire('app')); scene.blend(1); scene.release();
  expect(latest()).toMatchObject({ track: 'app', playing: true, volume: .28 });
  state.speech = true; player.sync(); expect(latest().volume).toBeCloseTo(.28 * .16);
  state.speech = false; player.sync(); expect(latest().volume).toBe(.28);
});
it('keeps mute, microphone, background, and exclusive holds authoritative through handoff', () => {
  releases.push(player.acquire('app')); state.muted = true; player.sync(); expect(latest().playing).toBe(false);
  state.muted = false; state.recording = true; player.sync(); expect(latest().playing).toBe(false);
  state.recording = false; Object.defineProperty(document, 'hidden', { configurable: true, value: true }); player.sync(); expect(latest().playing).toBe(false);
  Object.defineProperty(document, 'hidden', { configurable: true, value: false }); const end = player.holdExclusive(); expect(latest().playing).toBe(false);
  end(); expect(latest().playing).toBe(true);
});
it('stops when the last route leaves but survives a same-frame handoff', () => {
  const leave = player.acquire(); leave(); releases.push(player.acquire('app')); vi.advanceTimersByTime(200);
  expect(latest()).toMatchObject({ playing: true, track: 'app' });
  releases[0](); vi.advanceTimersByTime(200); expect(latest().playing).toBe(false);
});
