import { useEffect, useRef } from 'react';
import { getSharedAudioContext } from '@/utils/iosAudio';
import { soundtrack, type MusicTrack } from '@/services/music/soundtrack';

/** Keep the original cinematic sound, blending into the persistent score over
 * its final four seconds. Web Audio gain works on iOS where media.volume does not. */
export function useCinematicMusic(track: MusicTrack = 'onboarding') {
  const lease = useRef<ReturnType<typeof soundtrack.cinematic> | null>(null);
  const mediaGraph = useRef<{ source: MediaElementAudioSourceNode; gain: GainNode; context: AudioContext } | null>(null);
  useEffect(() => () => {
    lease.current?.release(); lease.current = null;
    mediaGraph.current?.source.disconnect(); mediaGraph.current?.gain.disconnect();
    mediaGraph.current = null;
  }, []);
  const progress = (video: HTMLVideoElement) => {
    if (!lease.current) lease.current = soundtrack.cinematic(track);
    const context = getSharedAudioContext();
    if (!mediaGraph.current && context?.state === 'running') {
      try {
        const source = context.createMediaElementSource(video), gain = context.createGain();
        source.connect(gain); gain.connect(context.destination);
        mediaGraph.current = { source, gain, context };
      } catch { /* Keep the video's native sound if Web Audio is unavailable. */ }
    }
    const blend = Number.isFinite(video.duration) ? Math.max(0, Math.min(1, (video.currentTime - (video.duration - 4)) / 4)) : 0;
    lease.current.blend(blend);
    const graph = mediaGraph.current;
    if (graph) graph.gain.gain.setTargetAtTime(soundtrack.isReady() ? 1 - blend : 1, graph.context.currentTime, 0.15);
  };
  const finish = () => { lease.current?.blend(1); soundtrack.unlock(); };
  return { progress, finish };
}
