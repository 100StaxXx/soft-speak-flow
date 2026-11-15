import { globalAudio } from './globalAudio';
import { getSharedAudioContext, resumeAudioContext } from './iosAudio';
import { safeLocalStorage } from './storage';
import { isVoiceCaptureActive, VOICE_CAPTURE_ACTIVITY } from '@/services/voiceCaptureActivity';

let bufferPromise: Promise<ArrayBuffer> | undefined;
const silent = () => document.hidden || isVoiceCaptureActive() || globalAudio.getMuted()
  || safeLocalStorage.getItem('sound_muted') === 'true';

/** Returns cleanup immediately, including cancellation while audio is loading. */
export function playMilestoneSound(): () => void {
  let cancelled = false;
  let source: AudioBufferSourceNode | undefined;
  let gain: GainNode | undefined;
  let unsubscribe = () => {};
  const stop = () => {
    cancelled = true;
    if (source) { source.onended = null; try { source.stop(); } catch { /* already ended */ } source.disconnect(); }
    gain?.disconnect();
    unsubscribe();
    document.removeEventListener('visibilitychange', changed);
    window.removeEventListener(VOICE_CAPTURE_ACTIVITY, changed);
  };
  const changed = () => { if (silent()) stop(); };
  if (silent()) return stop;
  unsubscribe = globalAudio.subscribe(changed);
  document.addEventListener('visibilitychange', changed);
  window.addEventListener(VOICE_CAPTURE_ACTIVITY, changed);
  void (async () => {
    try {
      const context = getSharedAudioContext();
      if (!context) { stop(); return; }
      if (context.state === 'suspended') await resumeAudioContext();
      if (cancelled || silent() || context.state !== 'running') { stop(); return; }
      bufferPromise ??= fetch('/sounds/milestone-rise.mp3').then(response => {
        if (!response.ok) throw new Error('Celebration sound unavailable');
        return response.arrayBuffer();
      }).catch(error => { bufferPromise = undefined; throw error; });
      const buffer = await context.decodeAudioData((await bufferPromise).slice(0));
      if (cancelled || silent()) { stop(); return; }
      const saved = Number(safeLocalStorage.getItem('sound_volume') ?? '0.5');
      const volume = Number.isFinite(saved) ? Math.min(1, Math.max(0, saved)) : 0.5;
      if (!volume) { stop(); return; }
      source = context.createBufferSource();
      source.buffer = buffer;
      gain = context.createGain();
      gain.gain.value = volume * 0.75;
      source.connect(gain); gain.connect(context.destination);
      source.onended = stop;
      source.start();
    } catch {
      stop();
    }
  })();
  return stop;
}
