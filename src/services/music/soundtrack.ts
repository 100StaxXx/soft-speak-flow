import { hasNativeSoundtrack, NativeSoundtrackController } from './nativeSoundtrack';
import { Capacitor } from '@capacitor/core';
import { safeLocalStorage } from '@/utils/storage';
import { globalAudio } from '@/utils/globalAudio';
import { getSharedAudioContext, iosAudioManager } from '@/utils/iosAudio';
import { isVoiceCaptureActive, VOICE_CAPTURE_ACTIVITY } from '@/services/voiceCaptureActivity';

// Includes 1.5 seconds of pre-roll for seamlessLoop, so playback starts at 4:20.
export const SOUNDTRACK_URL = '/sounds/cosmiq/invitation-journey-bed.m4a';
export const APP_SOUNDTRACK_URL = '/sounds/ambient-calm.mp3';
export type MusicTrack = 'onboarding' | 'app';
const TRACK_URLS: Record<MusicTrack, string> = { onboarding: SOUNDTRACK_URL, app: APP_SOUNDTRACK_URL };
export const MUSIC_SETTINGS_KEY = 'cosmiq:soundtrack:v1';
export const CINEMATIC_FINISHED_EVENT = 'cosmiq:cinematic-finished';
export type MusicSettings = { enabled: boolean; volume: number };
const DEFAULT_SETTINGS: MusicSettings = { enabled: true, volume: 0.28 };
export function readMusicSettings(): MusicSettings {
  try {
    const saved = JSON.parse(safeLocalStorage.getItem(MUSIC_SETTINGS_KEY) || '{}');
    return { enabled: typeof saved.enabled === 'boolean' ? saved.enabled : true,
      volume: typeof saved.volume === 'number' && Number.isFinite(saved.volume)
        ? Math.max(0, Math.min(1, saved.volume)) : DEFAULT_SETTINGS.volume };
  } catch { return { ...DEFAULT_SETTINGS }; }
}

// Overlap the original intro texture by 1.5 seconds, then let the audio
// clock loop the buffer sample-accurately. No JS timer is responsible for a seam.
export function seamlessLoop(context: BaseAudioContext, input: AudioBuffer): AudioBuffer {
  const overlap = Math.min(Math.round(input.sampleRate * 1.5), Math.floor(input.length / 4));
  const length = input.length - overlap;
  const output = context.createBuffer(input.numberOfChannels, length, input.sampleRate);
  for (let channel = 0; channel < input.numberOfChannels; channel++) {
    const source = input.getChannelData(channel), target = output.getChannelData(channel);
    target.set(source.subarray(overlap, length));
    for (let i = 0; i < overlap; i++) {
      const mix = i / Math.max(1, overlap - 1);
      // Equal-gain avoids a loudness bump when the two passages are correlated.
      target[length - overlap + i] = source[length + i] * (1 - mix) + source[i] * mix;
    }
  }
  return output;
}

/** One player for the entire app. Leases allow route/StrictMode handoffs without
 * resetting the musical clock. Never register this bed as foreground narration. */
export class SoundtrackPlayer {
  private settings = readMusicSettings();
  private native = new NativeSoundtrackController();
  private listeners = new Set<() => void>();
  private owners = new Map<symbol, MusicTrack>();
  private exclusive = new Set<symbol>();
  private cinematics = new Map<symbol, number>();
  private context: AudioContext | null = null;
  private buffer: AudioBuffer | null = null;
  private buffers = new Map<MusicTrack, AudioBuffer>();
  private loading = new Set<MusicTrack>();
  private currentTrack: MusicTrack | null = null;
  private outgoing = new Map<AudioBufferSourceNode, { gain: GainNode; timer: ReturnType<typeof setTimeout> }>();
  private source: AudioBufferSourceNode | null = null;
  private gain: GainNode | null = null;
  private offset = 0;
  private startedAt = 0;
  private target = -1;
  private observedClock: number | null = null;
  private clockProgressAt = 0;
  private recoveringClock = false;
  private clockRecoveryId = 0;
  private triedClockRecovery = false;
  private loadFailed = new Set<MusicTrack>();
  private removeListeners: (() => void) | null = null;
  private releaseTimer: ReturnType<typeof setTimeout> | undefined;
  private stopTimer: ReturnType<typeof setTimeout> | undefined;

  // Read-only engine state for an explicitly enabled local diagnostic build.
  getDiagnostics = () => ({
    native: hasNativeSoundtrack() ? this.native.state : undefined,
    time: new Date().toISOString(), platform: Capacitor.getPlatform(), protocol: location.protocol,
    context: this.context?.state ?? 'none', clock: this.context?.currentTime ?? 0,
    owners: [...this.owners.values()], track: this.currentTrack, loaded: [...this.buffers.keys()],
    loading: [...this.loading], failed: [...this.loadFailed], source: Boolean(this.source),
    target: this.target, gain: this.gain?.gain.value ?? null, settings: this.settings,
    globalMuted: globalAudio.getMuted(), recording: isVoiceCaptureActive(), hidden: document.hidden,
    exclusive: this.exclusive.size, cinematics: [...this.cinematics.values()],
    recoveringClock: this.recoveringClock, triedClockRecovery: this.triedClockRecovery,
    foreground: iosAudioManager.hasActiveAudio(), speaking: window.speechSynthesis?.speaking ?? false,
  });
  getSnapshot = () => this.settings;
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener); }; };
  setSettings = (next: Partial<MusicSettings>) => {
    this.settings = { enabled: next.enabled ?? this.settings.enabled,
      volume: Number.isFinite(next.volume) ? Math.max(0, Math.min(1, next.volume!)) : this.settings.volume };
    safeLocalStorage.setItem(MUSIC_SETTINGS_KEY, JSON.stringify(this.settings));
    this.listeners.forEach(listener => listener());
    if (this.owners.size && this.settings.enabled && !globalAudio.getMuted() && !isVoiceCaptureActive()) {
      this.unlock();
    }
    this.sync();
  };
  acquire = (track: MusicTrack = 'onboarding') => {
    const owner = Symbol(); this.owners.set(owner, track); clearTimeout(this.releaseTimer);
    this.attach(); this.unlock(); this.sync();
    return () => {
      this.owners.delete(owner);
      this.sync();
      // React mounts the next page in the same handoff. Keep its existing source.
      if (!this.owners.size) this.releaseTimer = setTimeout(() => {
        if (this.owners.size) return;
        this.stop(); this.offset = 0; this.removeListeners?.(); this.removeListeners = null;
      }, 150);
    };
  };
  holdExclusive = () => {
    const owner = Symbol(); this.exclusive.add(owner); this.sync();
    return () => { this.exclusive.delete(owner); this.sync(); };
  };
  cinematic = (track: MusicTrack = 'onboarding') => {
    const owner = Symbol(); this.cinematics.set(owner, 0);
    const releaseMusic = this.acquire(track);
    return {
      blend: (level: number) => { this.cinematics.set(owner, Math.max(0, Math.min(1, level))); this.sync(); },
      release: () => { this.cinematics.delete(owner); releaseMusic(); this.sync(); },
    };
  };
  isReady = () => hasNativeSoundtrack() ? this.native.state.playing : Boolean(this.source && this.context?.state === 'running' && this.settings.enabled && this.settings.volume > 0 && !globalAudio.getMuted());
  // Native video playback does not guarantee that Web Audio was unlocked.
  // Retry at handoff and on completed touch/click gestures, not pointerdown alone.
  unlock = () => {
    if (hasNativeSoundtrack()) { this.sync(); return; }
    if (this.recoveringClock) return;
    if (!this.owners.size || !this.settings.enabled || this.settings.volume === 0 || this.exclusive.size > 0 || globalAudio.getMuted() || isVoiceCaptureActive() || document.hidden) return;
    this.context ??= getSharedAudioContext();
    if (!this.context || this.context.state === 'running' || this.context.state === 'closed') return;
    void this.context.resume().then(this.sync).catch(() => undefined);
  };
  private attach() {
    if (this.removeListeners) return;
    const gesture = () => {
      if (!this.owners.size || !this.settings.enabled || globalAudio.getMuted() || isVoiceCaptureActive()) return;
      this.triedClockRecovery = false;
      this.unlock();
      // A failed local fetch gets a new attempt only on an intentional gesture.
      this.loadFailed.clear(); this.sync();
    };
    const events = ['play', 'pause', 'ended', 'volumechange', 'visibilitychange'];
    events.forEach(name => document.addEventListener(name, this.sync, true));
    const gestures = ['pointerdown', 'touchend', 'click', 'keydown'];
    gestures.forEach(name => document.addEventListener(name, gesture, true));
    const resume = () => {
      if (!document.hidden && !isVoiceCaptureActive() && this.context && this.settings.enabled && !globalAudio.getMuted()) {
        this.unlock();
      }
      this.sync();
    };
    document.addEventListener('visibilitychange', resume);
    document.addEventListener('resume', resume);
    window.addEventListener(VOICE_CAPTURE_ACTIVITY, resume);
    // Unmute happens after the capture-phase gesture, which still saw muted=true.
    // Resume here as part of that same control action, rather than only syncing.
    const unsubscribe = globalAudio.subscribe(resume);
    // iOS can interrupt Web Audio when a native video or audio session ends.
    // Reconcile that transition without requiring a background/foreground cycle.
    const context = hasNativeSoundtrack() ? null : (this.context ??= getSharedAudioContext());
    context?.addEventListener('statechange', resume);
    // Includes detached mentor Audio elements and browser speech synthesis.
    const timer = setInterval(() => { this.sync(); this.checkClock(); }, 250);
    this.removeListeners = () => {
      events.forEach(name => document.removeEventListener(name, this.sync, true));
      gestures.forEach(name => document.removeEventListener(name, gesture, true));
      document.removeEventListener('visibilitychange', resume);
      document.removeEventListener('resume', resume);
      window.removeEventListener(VOICE_CAPTURE_ACTIVITY, resume);
      context?.removeEventListener('statechange', resume);
      unsubscribe(); clearInterval(timer);
    };
  }
  private wantsPlayback() {
    return this.owners.size > 0 && this.settings.enabled && this.settings.volume > 0
      && !globalAudio.getMuted() && !isVoiceCaptureActive() && !document.hidden && !this.exclusive.size;
  }
  private checkClock() {
    if (this.recoveringClock) return;
    const context = this.context;
    if (Capacitor.getPlatform() !== 'ios' || !context || context.state !== 'running'
      || !this.source || this.target <= 0 || !this.wantsPlayback()) {
      this.observedClock = null; this.triedClockRecovery = false; return;
    }
    if (this.observedClock === null || context.currentTime !== this.observedClock) {
      this.observedClock = context.currentTime; this.clockProgressAt = Date.now();
      this.triedClockRecovery = false; return;
    }
    if (Date.now() - this.clockProgressAt < 1000 || this.triedClockRecovery) return;
    // WebKit can report running while currentTime is frozen after backgrounding.
    // Cycling the context restores its hardware clock without rewinding sources.
    // One attempt per stall; a real clock advance or explicit gesture re-arms it.
    this.triedClockRecovery = true; this.recoveringClock = true;
    const recoveryId = ++this.clockRecoveryId;
    // A WebKit promise may never settle. Don't block future user gestures forever.
    const timeout = setTimeout(() => {
      if (this.clockRecoveryId === recoveryId) this.recoveringClock = false;
    }, 2000);
    void context.suspend().then(async () => {
      if (this.wantsPlayback()) await context.resume();
    }).catch(() => undefined).finally(() => {
      clearTimeout(timeout);
      if (this.clockRecoveryId === recoveryId) this.recoveringClock = false;
      this.sync();
    });
  }
  private stop() {
    if (hasNativeSoundtrack()) this.native.update({ track: this.currentTrack ?? 'onboarding', playing: false, volume: 0, fade: 0 });
    clearTimeout(this.stopTimer);
    for (const [source, entry] of this.outgoing) {
      clearTimeout(entry.timer); source.stop(); source.disconnect(); entry.gain.disconnect();
    }
    this.outgoing.clear();
    if (this.source && this.context && this.buffer) {
      this.offset = (this.offset + this.context.currentTime - this.startedAt) % this.buffer.duration;
      this.source.stop(); this.source.disconnect(); this.source = null;
    }
    this.target = -1;
  }
  private ramp(value: number, seconds = 1.2) {
    if (!this.context || !this.gain || this.target === value) return;
    this.target = value;
    const param = this.gain.gain, now = this.context.currentTime;
    // Smooth re-targeting instead of discontinuously assigning a new volume.
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
    else { param.cancelScheduledValues(now); param.setValueAtTime(param.value, now); }
    if (seconds === 0) param.setValueAtTime(value, now);
    else param.setTargetAtTime(value, now, seconds / 4);
  }
  private load(track: MusicTrack) {
    if (this.buffers.has(track) || this.loading.has(track) || this.loadFailed.has(track) || !this.context) return;
    const context = this.context;
    this.loading.add(track);
    void fetch(TRACK_URLS[track]).then(response => {
      // Capacitor iOS's WebViewAssetHandler sends bundled media as URLResponse,
      // not HTTPURLResponse: valid audio has status 0 and ok=false. Only allow
      // this for our fixed local track URLs on the native capacitor scheme.
      const nativeMedia = Capacitor.getPlatform() === 'ios'
        && globalThis.location.protocol === 'capacitor:' && response.status === 0
        && response.type !== 'opaque' && response.type !== 'error';
      if (!response.ok && !nativeMedia) throw new Error('Music unavailable');
      return response.arrayBuffer();
    }).then(bytes => {
      if (!bytes.byteLength) throw new Error('Music file is empty');
      return context.decodeAudioData(bytes);
    }).then(decoded => {
      this.buffers.set(track, seamlessLoop(context, decoded));
    }).catch(() => { this.loadFailed.add(track); }).finally(() => { this.loading.delete(track); this.sync(); });
  }
  private beginTrack(track: MusicTrack, buffer: AudioBuffer) {
    const context = this.context!;
    if (this.source && this.gain) {
      const source = this.source, gain = this.gain;
      this.ramp(0, 2);
      const timer = setTimeout(() => {
        source.stop(); source.disconnect(); gain.disconnect(); this.outgoing.delete(source);
      }, 2500);
      this.outgoing.set(source, { gain, timer });
      this.source = null; this.gain = null;
    }
    if (this.currentTrack !== track) this.offset = 0;
    this.currentTrack = track; this.buffer = buffer;
    if (!this.gain) {
      this.gain = context.createGain(); this.gain.gain.value = 0; this.gain.connect(context.destination);
    }
    this.source = context.createBufferSource(); this.source.buffer = buffer;
    this.source.loop = true; this.source.connect(this.gain); this.startedAt = context.currentTime;
    this.gain.gain.setValueAtTime(0, context.currentTime); this.target = -1;
    this.source.start(0, this.offset);
  }
  sync = () => {
    if (!this.owners.size) return;
    if (hasNativeSoundtrack()) {
      const track: MusicTrack = [...this.owners.values()].includes('app') ? 'app' : 'onboarding';
      const media = [...document.querySelectorAll<HTMLMediaElement>('audio, video')].some(item =>
        !item.paused && !item.ended && !item.muted && item.volume > 0 && !item.hasAttribute('data-soundtrack-cinematic'));
      const foreground = media || iosAudioManager.hasActiveAudio() || window.speechSynthesis?.speaking;
      const volume = this.settings.volume * Math.min(1, ...this.cinematics.values()) * (foreground ? 0.16 : 1);
      this.currentTrack = track;
      this.native.update({ track, playing: this.wantsPlayback(), volume, fade: foreground ? 0.25 : 2 });
      return;
    }
    const recording = isVoiceCaptureActive();
    const silent = document.hidden || recording || globalAudio.getMuted();
    if (silent) { this.ramp(0, 0); this.stop(); return; }
    if (!this.settings.enabled || this.settings.volume === 0 || this.exclusive.size > 0) {
      this.ramp(0, 0.6);
      if (!this.stopTimer) this.stopTimer = setTimeout(() => { this.stopTimer = undefined; this.stop(); }, 650);
      return;
    }
    clearTimeout(this.stopTimer); this.stopTimer = undefined;
    this.context ??= getSharedAudioContext();
    if (!this.context) return;
    const track: MusicTrack = [...this.owners.values()].includes('app') ? 'app' : 'onboarding';
    this.load(track);
    if (this.context.state !== 'running') return;
    const nextBuffer = this.buffers.get(track);
    if (nextBuffer && (!this.source || this.currentTrack !== track)) this.beginTrack(track, nextBuffer);
    if (!this.source) return;
    const media = [...document.querySelectorAll<HTMLMediaElement>('audio, video')].filter(item =>
      !item.paused && !item.ended && !item.muted && item.volume > 0 && !item.hasAttribute('data-soundtrack-cinematic'));
    const cinematicLevel = Math.min(1, ...this.cinematics.values());
    const foreground = media.length > 0 || iosAudioManager.hasActiveAudio() || window.speechSynthesis?.speaking;
    this.ramp(this.settings.volume * cinematicLevel * (foreground ? 0.16 : 1), foreground ? 0.25 : 2);
  };
}
export const soundtrack = new SoundtrackPlayer();

// This module is excluded from normal builds. No account, message or voice data.
if (import.meta.env.VITE_AUDIO_DIAGNOSTICS === 'true' && Capacitor.getPlatform() === 'ios') {
  void import('./nativeMusicDiagnostics').then(({ startNativeMusicDiagnostics }) => {
    startNativeMusicDiagnostics(() => soundtrack.getDiagnostics());
  });
}
