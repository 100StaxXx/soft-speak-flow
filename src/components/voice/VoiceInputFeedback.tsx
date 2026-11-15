import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Loader2, Square, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { VoiceInputState } from '@/hooks/useVoiceInput';
import './voiceInput.css';

type Props = {
  state?: VoiceInputState; audioLevel?: number; elapsedSeconds?: number; transcript?: string;
  onStop: () => void; onCancel: () => void; onSend?: () => void; sendDisabled?: boolean;
};
// The center bars follow the current microphone sample. Only the fading trail is sampled on a timer.
export function VoiceWave({level, listening}: {level:number; listening:boolean}) {
  const latest = useRef(level);
  latest.current = level;
  const [trail, setTrail] = useState<number[]>(() => Array(10).fill(0));
  useEffect(() => {
    if (!listening) return;
    const timer = setInterval(() => setTrail(history => [latest.current, ...history.slice(0, -1)]), 75);
    return () => clearInterval(timer);
  }, [listening]);
  const half = [level, ...trail];
  return <div className="voice-input-wave" aria-hidden="true">
    {[...half].reverse().concat(half).map((sample,index) =>
      <span key={index} style={{height: (3 + sample * 29) + 'px'}} />)}
  </div>;
}

export function VoiceInputFeedback({ state = 'idle', audioLevel = 0, elapsedSeconds = 0, transcript = '', onStop, onCancel, onSend, sendDisabled = false }: Props) {
  if (state === 'idle') return null;
  const label = state === 'starting' ? 'Connecting microphone…' : state === 'stopping' ? 'Finishing your words…' : 'Listening';
  return <section className="voice-input-feedback" aria-label="Voice input">
    <div className="voice-input-controls">
      <Button type="button" variant="ghost" size="icon" aria-label="Cancel" onClick={onCancel}><X size={22}/></Button>
      <VoiceWave key={state} listening={state === 'listening'} level={state === 'listening' ? audioLevel : 0}/>
      <Button type="button" variant="ghost" size="icon" aria-label="Stop recording" disabled={state !== 'listening'} onClick={onStop}>{state === 'listening' ? <Square size={16} fill="currentColor"/> : <Loader2 size={18} className="animate-spin motion-reduce:animate-none"/>}</Button>
      {onSend && <Button type="button" size="icon" className="voice-input-send" aria-label="Send answer" disabled={state !== 'listening' || !transcript.trim() || sendDisabled} onClick={onSend}><ArrowUp size={24}/></Button>}
    </div>
    <div className="voice-input-feedback-header"><span role="status">{label}</span><span className="voice-input-time" aria-label={`${elapsedSeconds} seconds recorded`}>{Math.floor(elapsedSeconds / 60)}:{String(elapsedSeconds % 60).padStart(2, '0')} / 1:00</span></div>
    {transcript && <p className="voice-input-transcript">{transcript}</p>}
  </section>;
}
