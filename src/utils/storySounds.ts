import { globalAudio } from './globalAudio';
import { getSharedAudioContext, resumeAudioContext } from './iosAudio';
import { safeLocalStorage } from './storage';
import { isVoiceCaptureActive, VOICE_CAPTURE_ACTIVITY } from '@/services/voiceCaptureActivity';

type StorySound = 'open' | 'page' | 'finish' | 'campaign';
let stopCurrent: (() => void) | undefined;
let lastStarted = -Infinity;
let request = 0;
const silent = () => document.hidden || isVoiceCaptureActive() || globalAudio.getMuted()
  || safeLocalStorage.getItem('sound_muted') === 'true';

/** Short, local paper/chime cues. Audio failure must never delay an action. */
export async function playStorySound(kind: StorySound): Promise<void> {
  if (typeof document === 'undefined' || silent()) return;
  const token = ++request;
  try {
    const context = getSharedAudioContext();
    if (!context) return;
    if (context.state === 'suspended') await resumeAudioContext();
    if (token !== request || silent() || context.state !== 'running') return;
    const now = context.currentTime;
    if (now - lastStarted < 0.12) return; // Rapid double taps should not stack cues.
    const saved = Number(safeLocalStorage.getItem('sound_volume') ?? '0.5');
    const volume = Number.isFinite(saved) ? Math.max(0, Math.min(1, saved)) : 0.5;
    if (!volume) return;
    stopCurrent?.();
    lastStarted = now;
    const master = context.createGain();
    master.gain.setValueAtTime(volume, now);
    master.connect(context.destination);
    const nodes: AudioNode[] = [master];
    let disposed = false;
    const stop = () => {
      if (disposed) return;
      disposed = true;
      nodes.forEach(node => node.disconnect());
      unsubscribe();
      document.removeEventListener('visibilitychange', changed);
      window.removeEventListener(VOICE_CAPTURE_ACTIVITY, changed);
      if (stopCurrent === stop) stopCurrent = undefined;
    };
    const changed = () => { if (silent()) stop(); };
    const unsubscribe = globalAudio.subscribe(changed);
    document.addEventListener('visibilitychange', changed);
    window.addEventListener(VOICE_CAPTURE_ACTIVITY, changed);
    stopCurrent = stop;
    const duration = kind === 'page' ? 0.23 : 0.85;
    if (kind === 'open' || kind === 'page') {
      const length = Math.ceil(context.sampleRate * duration);
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
      const paper = context.createBufferSource(), filter = context.createBiquadFilter(), envelope = context.createGain();
      paper.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = kind === 'page' ? 1700 : 950; filter.Q.value = 0.7;
      envelope.gain.setValueAtTime(0, now);
      envelope.gain.linearRampToValueAtTime(0.08, now + 0.035);
      envelope.gain.exponentialRampToValueAtTime(0.001, now + duration);
      paper.connect(filter); filter.connect(envelope); envelope.connect(master);
      nodes.push(paper, filter, envelope); paper.start(now); paper.stop(now + duration);
    }
    if (kind !== 'page') {
      // Quiet D-major shimmer, matching the direction of the app soundtrack.
      const notes = kind === 'open' ? [587.33, 880] : [587.33, 739.99, 880];
      notes.forEach((frequency, index) => {
        const tone = context.createOscillator(), envelope = context.createGain();
        const start = now + index * 0.09;
        tone.type = 'sine'; tone.frequency.value = frequency;
        envelope.gain.setValueAtTime(0, start);
        envelope.gain.linearRampToValueAtTime(0.045, start + 0.025);
        envelope.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
        tone.connect(envelope); envelope.connect(master); nodes.push(tone, envelope);
        tone.start(start); tone.stop(start + 0.5);
      });
    }
    window.setTimeout(stop, 1000);
  } catch {
    stopCurrent?.();
    // Optional audio never blocks reading, campaign saving, or navigation.
  }
}
