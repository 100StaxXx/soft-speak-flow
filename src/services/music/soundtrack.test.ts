import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state = vi.hoisted(() => ({ muted: false, recording: false, foreground: false, platform: 'web', context: null as any, muteListeners: new Set<() => void>() }));
vi.mock('@capacitor/core', () => ({ registerPlugin: () => ({ update: vi.fn() }), Capacitor: { isPluginAvailable: () => false, registerPlugin: vi.fn(), getPlatform: () => state.platform } }));
vi.mock('@/utils/globalAudio', () => ({ globalAudio: { getMuted: () => state.muted, subscribe: (fn: () => void) => { state.muteListeners.add(fn); return () => state.muteListeners.delete(fn); } } }));
vi.mock('@/utils/iosAudio', () => ({ getSharedAudioContext: () => state.context, iosAudioManager: { hasActiveAudio: () => state.foreground } }));
vi.mock('@/services/voiceCaptureActivity', () => ({ isVoiceCaptureActive: () => state.recording, VOICE_CAPTURE_ACTIVITY: 'voice-test' }));
import { SoundtrackPlayer, seamlessLoop, readMusicSettings, MUSIC_SETTINGS_KEY, APP_SOUNDTRACK_URL, SOUNDTRACK_URL } from './soundtrack';
function buffer(channels = 2, length = 100, sampleRate = 10) {
  const data = Array.from({ length: channels }, () => Float32Array.from({ length }, (_, i) => Math.sin(i / 5)));
  return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (channel: number) => data[channel] } as AudioBuffer;
}
let player: SoundtrackPlayer, releases: Array<() => void>, sources: any[], param: any;
const settle = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };
beforeEach(() => {
  vi.useFakeTimers(); localStorage.clear(); state.muted = state.recording = state.foreground = false; state.platform = 'web';
  Object.defineProperty(document, 'hidden', { configurable: true, value: false });
  sources = []; releases = [];
  param = { value: 0, setValueAtTime: vi.fn(), setTargetAtTime: vi.fn(), cancelAndHoldAtTime: vi.fn() };
  const contextEvents = new EventTarget();
  state.context = { addEventListener: contextEvents.addEventListener.bind(contextEvents), removeEventListener: contextEvents.removeEventListener.bind(contextEvents), dispatchEvent: contextEvents.dispatchEvent.bind(contextEvents), currentTime: 0, state: 'running', destination: {}, suspend: vi.fn().mockResolvedValue(undefined), resume: vi.fn().mockResolvedValue(undefined),
    decodeAudioData: vi.fn().mockResolvedValue(buffer()), createBuffer: buffer,
    createGain: () => ({ gain: param, connect: vi.fn(), disconnect: vi.fn() }),
    createBufferSource: () => { const source = { start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn(), loop: false }; sources.push(source); return source; } };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }));
  player = new SoundtrackPlayer();
});
afterEach(() => { releases.forEach(fn => fn()); vi.advanceTimersByTime(200); vi.clearAllTimers(); vi.useRealTimers(); vi.unstubAllGlobals(); state.muteListeners.clear(); document.body.innerHTML = ''; });
async function start() { releases.push(player.acquire()); await settle(); }
const target = () => param.setTargetAtTime.mock.calls.at(-1)?.[0];

describe('persistent music', () => {
  it('keeps one audio clock through page handoffs and loops without timers', async () => {
    const release = player.acquire(); await settle(); release(); releases.push(player.acquire()); await settle();
    expect(sources).toHaveLength(1); expect(sources[0].loop).toBe(true);
    vi.advanceTimersByTime(90000); expect(sources).toHaveLength(1); expect(sources[0].stop).not.toHaveBeenCalled();
  });
  it('stops after the final owner leaves and ignores a stale fetch completion', async () => {
    let complete!: (result: unknown) => void;
    vi.mocked(fetch).mockReturnValue(new Promise(resolve => { complete = resolve as typeof complete; }));
    const release = player.acquire(); release(); vi.advanceTimersByTime(200);
    complete({ ok: true, arrayBuffer: async () => new ArrayBuffer(1) }); await settle();
    expect(sources).toHaveLength(0); expect(state.muteListeners.size).toBe(0);
  });
  it('fades down for a mentor and returns to the same source afterward', async () => {
    await start(); const normal = target(); state.foreground = true; player.sync();
    expect(target()).toBeCloseTo(normal * 0.16); state.foreground = false; player.sync();
    expect(target()).toBe(normal); expect(sources).toHaveLength(1);
  });
  it('ducks browser story narration without blocking it', async () => {
    vi.stubGlobal('speechSynthesis', { speaking: true }); await start(); expect(target()).toBeCloseTo(0.28 * 0.16);
  });
  it('pauses immediately for the microphone and resumes from its position', async () => {
    await start(); state.context.currentTime = 3; state.recording = true; window.dispatchEvent(new Event('voice-test'));
    expect(sources[0].stop).toHaveBeenCalledOnce(); state.recording = false; window.dispatchEvent(new Event('voice-test')); await settle();
    expect(sources[1].start).toHaveBeenCalledWith(0, 3);
  });
  it('does not fetch or start when the microphone already owns audio', async () => {
    state.recording = true; await start(); expect(fetch).not.toHaveBeenCalled(); expect(sources).toHaveLength(0);
  });
  it('respects global mute and does not restart while muted', async () => {
    await start(); state.muted = true; state.muteListeners.forEach(fn => fn());
    expect(sources[0].stop).toHaveBeenCalledOnce(); document.dispatchEvent(new Event('pointerdown')); await settle(); expect(sources).toHaveLength(1);
  });
  it('pauses in the background, then resumes without rewinding', async () => {
    await start(); state.context.currentTime = 4;
    Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange'));
    expect(sources[0].stop).toHaveBeenCalledOnce();
    Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); await settle();
    expect(sources[1].start).toHaveBeenCalledWith(0, 4);
  });
  it('leaves a game exclusive ownership and restores music after the game', async () => {
    await start(); const end = player.holdExclusive(); expect(target()).toBe(0); expect(sources[0].stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(650); expect(sources[0].stop).toHaveBeenCalledOnce(); end(); expect(sources).toHaveLength(2);
  });
  it('fades under cinematics without resetting the underlying score', async () => {
    await start(); const scene = player.cinematic(); expect(target()).toBe(0);
    scene.blend(0.5); expect(target()).toBeCloseTo(0.14); scene.release(); expect(target()).toBeCloseTo(0.28); expect(sources).toHaveLength(1);
  });
  it('retries a blocked context only after a gesture', async () => {
    state.context.state = 'suspended'; await start(); expect(sources).toHaveLength(0);
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    document.dispatchEvent(new Event('pointerdown')); await settle(); expect(sources).toHaveLength(1);
  });
  it('does not repeatedly fetch broken assets', async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false } as Response); await start(); vi.advanceTimersByTime(10000); await settle();
    expect(fetch).toHaveBeenCalledTimes(1); expect(sources).toHaveLength(0);
  });
  it('fades music off and keeps its setting after reload', async () => {
    await start(); player.setSettings({ enabled: false, volume: 0.4 }); expect(target()).toBe(0);
    expect(sources[0].stop).not.toHaveBeenCalled(); vi.advanceTimersByTime(650); expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(new SoundtrackPlayer().getSnapshot()).toEqual({ enabled: false, volume: 0.4 });
  });
  it('recovers from invalid preferences', () => {
    localStorage.setItem(MUSIC_SETTINGS_KEY, 'invalid'); expect(readMusicSettings()).toEqual({ enabled: true, volume: 0.28 });
    localStorage.setItem(MUSIC_SETTINGS_KEY, '{"volume":8,"enabled":false}'); expect(readMusicSettings()).toEqual({ enabled: false, volume: 1 });
  });
  it('constructs a continuous loop seam with adjacent original samples', () => {
    const input = buffer(), output = seamlessLoop(state.context, input), fade = 15;
    expect(output.length).toBe(input.length - fade);
    expect(output.getChannelData(0)[0]).toBe(input.getChannelData(0)[fade]);
    expect(output.getChannelData(0).at(-1)).toBe(input.getChannelData(0)[fade - 1]);
    expect(Math.max(...output.getChannelData(0).map(Math.abs))).toBeLessThanOrEqual(1);
  });
});


describe('onboarding to original app music', () => {
  it('keeps the intro playing until the full app track is ready, then crossfades', async () => {
    await start();
    let finish!: (value: unknown) => void;
    vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { finish = resolve as typeof finish; }));
    releases.push(player.acquire('app'));
    expect(fetch).toHaveBeenLastCalledWith(APP_SOUNDTRACK_URL);
    expect(sources).toHaveLength(1);
    expect(sources[0].stop).not.toHaveBeenCalled();
    finish({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }); await settle();
    expect(sources).toHaveLength(2);
    expect(sources[0].stop).not.toHaveBeenCalled();
    vi.advanceTimersByTime(2500);
    expect(sources[0].stop).toHaveBeenCalledOnce();
    expect(sources[1].stop).not.toHaveBeenCalled();
  });
  it('starts the original track on daily app entry without fetching the onboarding loop', async () => {
    releases.push(player.acquire('app')); await settle();
    expect(fetch).toHaveBeenCalledExactlyOnceWith(APP_SOUNDTRACK_URL);
    const releaseNext = player.acquire('app'); releaseNext(); await settle();
    expect(sources).toHaveLength(1);
  });
  it('stops both sides of a crossfade immediately when recording begins', async () => {
    await start(); releases.push(player.acquire('app')); await settle();
    expect(sources).toHaveLength(2);
    state.recording = true; window.dispatchEvent(new Event('voice-test'));
    sources.forEach(source => expect(source.stop).toHaveBeenCalledOnce());
    vi.advanceTimersByTime(3000);
    sources.forEach(source => expect(source.stop).toHaveBeenCalledOnce());
  });
  it('does not let a late intro download replace app music', async () => {
    let finish!: (value: unknown) => void;
    vi.mocked(fetch).mockReturnValueOnce(new Promise(resolve => { finish = resolve as typeof finish; }));
    releases.push(player.acquire()); releases.push(player.acquire('app')); await settle();
    expect(fetch).toHaveBeenNthCalledWith(1, SOUNDTRACK_URL);
    expect(sources).toHaveLength(1);
    finish({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) }); await settle();
    expect(sources).toHaveLength(1);
  });
  it('retries on a completed touch even if the first resume promise never settled', async () => {
    state.context.state = 'suspended';
    state.context.resume.mockReturnValueOnce(new Promise(() => {}));
    await start(); expect(sources).toHaveLength(0);
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    document.dispatchEvent(new Event('touchend')); await settle();
    expect(sources).toHaveLength(1); expect(player.isReady()).toBe(true);
  });
  it('attempts to resume at the cinematic handoff and never reports suspended sound as ready', async () => {
    await start(); state.context.state = 'suspended'; expect(player.isReady()).toBe(false);
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    player.unlock(); await settle(); expect(player.isReady()).toBe(true); expect(sources).toHaveLength(1);
  });
});


describe('iOS bundled media responses', () => {
  function nativeResponse(byteLength = 4) {
    state.platform = 'ios';
    vi.stubGlobal('location', { protocol: 'capacitor:' });
    vi.mocked(fetch).mockResolvedValue({ ok: false, status: 0, type: 'basic',
      arrayBuffer: async () => new ArrayBuffer(byteLength) } as Response);
  }
  it.each(['onboarding', 'app'] as const)('plays %s from the native media handler without an HTTP status', async track => {
    nativeResponse(); releases.push(player.acquire(track)); await settle();
    expect(state.context.decodeAudioData).toHaveBeenCalledOnce();
    expect(sources).toHaveLength(1); expect(player.isReady()).toBe(true);
  });
  it('rejects empty native media instead of decoding it', async () => {
    nativeResponse(0); await start();
    expect(state.context.decodeAudioData).not.toHaveBeenCalled(); expect(sources).toHaveLength(0);
  });
  it('rejects a real HTTP error even inside the native app', async () => {
    nativeResponse(); vi.mocked(fetch).mockResolvedValue({ ok: false, status: 404,
      arrayBuffer: async () => new ArrayBuffer(4) } as Response);
    await start(); expect(state.context.decodeAudioData).not.toHaveBeenCalled(); expect(sources).toHaveLength(0);
  });
  it('does not accept status zero from web requests', async () => {
    nativeResponse(); vi.stubGlobal('location', { protocol: 'https:' });
    await start(); expect(state.context.decodeAudioData).not.toHaveBeenCalled();
  });
  it('does not accept opaque responses from the native app', async () => {
    nativeResponse(); vi.mocked(fetch).mockResolvedValue({ ok: false, status: 0, type: 'opaque',
      arrayBuffer: async () => new ArrayBuffer(4) } as Response);
    await start(); expect(state.context.decodeAudioData).not.toHaveBeenCalled();
  });
  it('keeps invalid audio stopped and allows a gesture to retry valid audio', async () => {
    nativeResponse(); state.context.decodeAudioData.mockRejectedValueOnce(new Error('Invalid audio'));
    await start(); expect(sources).toHaveLength(0);
    vi.advanceTimersByTime(1000); await settle(); expect(fetch).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('touchend')); await settle();
    expect(sources).toHaveLength(1); expect(player.isReady()).toBe(true);
  });
});


describe('audio session recovery', () => {
  it('resumes on global unmute after iOS suspends the silent context', async () => {
    await start(); state.muted = true; state.muteListeners.forEach(fn => fn());
    state.context.state = 'suspended';
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    state.muted = false; state.muteListeners.forEach(fn => fn()); await settle();
    expect(state.context.resume).toHaveBeenCalledOnce();
    expect(player.isReady()).toBe(true); expect(sources).toHaveLength(2);
  });
  it('recovers an interrupted context without leaving the page', async () => {
    await start(); state.context.state = 'interrupted';
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    state.context.dispatchEvent(new Event('statechange')); await settle();
    expect(state.context.resume).toHaveBeenCalledOnce(); expect(player.isReady()).toBe(true);
    expect(sources).toHaveLength(1);
  });
  it('does not resume a state change while intentionally muted or recording', async () => {
    await start(); state.context.state = 'suspended'; state.muted = true;
    state.context.dispatchEvent(new Event('statechange')); await settle();
    state.muted = false; state.recording = true;
    state.context.dispatchEvent(new Event('statechange')); await settle();
    expect(state.context.resume).not.toHaveBeenCalled();
  });
});


describe('iOS running-but-frozen audio clock', () => {
  it('cycles a frozen context once and keeps the same musical position', async () => {
    state.platform = 'ios'; await start(); state.context.currentTime = 8.68;
    state.context.suspend.mockImplementation(async () => { state.context.state = 'suspended'; });
    state.context.resume.mockImplementation(async () => { state.context.state = 'running'; });
    await vi.advanceTimersByTimeAsync(1500);
    expect(state.context.suspend).toHaveBeenCalledOnce(); expect(state.context.resume).toHaveBeenCalledOnce();
    expect(sources).toHaveLength(1); expect(sources[0].stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000); expect(state.context.suspend).toHaveBeenCalledOnce();
  });
  it('does not reset a clock that is progressing normally', async () => {
    state.platform = 'ios'; await start();
    for (let i = 0; i < 10; i++) { state.context.currentTime += .25; await vi.advanceTimersByTimeAsync(250); }
    expect(state.context.suspend).not.toHaveBeenCalled();
  });
  it('does not resume a recovery if recording started while suspend was pending', async () => {
    state.platform = 'ios'; await start();
    let finish!: () => void;
    state.context.suspend.mockReturnValue(new Promise<void>(resolve => { finish = resolve; }));
    await vi.advanceTimersByTimeAsync(1500);
    expect(state.context.suspend).toHaveBeenCalledOnce();
    state.recording = true; window.dispatchEvent(new Event('voice-test')); finish(); await settle();
    expect(state.context.resume).not.toHaveBeenCalled();
  });
});
