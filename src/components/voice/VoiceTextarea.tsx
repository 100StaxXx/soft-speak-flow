import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Mic } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Textarea, type TextareaProps } from '@/components/ui/textarea';
import { useVoiceInput } from '@/hooks/useVoiceInput';
import { VoiceInputFeedback } from './VoiceInputFeedback';
type Activity = (id: string, active: boolean) => void;
/** Track each field so switching microphones cannot unlock a form too soon. */
export function useVoiceForm() {
  const [active, setActive] = useState<Set<string>>(() => new Set());
  const onVoiceActivity = useCallback<Activity>((id, recording) => {
    setActive(previous => {
      if (previous.has(id) === recording) return previous;
      const next = new Set(previous);
      if (recording) next.add(id); else next.delete(id);
      return next;
    });
  }, []);
  return { isDictating: active.size > 0, onVoiceActivity };
}
type Props = Omit<TextareaProps, 'value' | 'onChange' | 'defaultValue'> & {
  value: string; onValueChange: (value: string) => void;
  speechLabel: string; onVoiceActivity: Activity;
};
/** Dictation edits a field; the form's existing Save action remains explicit. */
export function VoiceTextarea({ value, onValueChange, speechLabel, onVoiceActivity, disabled, readOnly, maxLength, ...props }: Props) {
  const id = useId(), field = useRef<HTMLTextAreaElement>(null);
  const [error, setError] = useState('');
  const voice = useVoiceInput({
    autoStopOnSilence: false,
    onFinalResult: words => {
      const next = `${value}${value && !/\s$/.test(value) ? ' ' : ''}${words}`;
      onValueChange(maxLength === undefined ? next : next.slice(0, maxLength));
      if (maxLength !== undefined && next.length > maxLength) setError(`This field has a ${maxLength}-character limit. Review the ending before saving.`);
    },
    onError: setError,
  });
  useEffect(() => {
    onVoiceActivity(id, voice.isRecording);
    return () => onVoiceActivity(id, false);
  }, [id, voice.isRecording, onVoiceActivity]);
  useEffect(() => { if (disabled || readOnly) voice.cancelRecording(); }, [disabled, readOnly, voice.cancelRecording]);
  return <div className="min-w-0 space-y-1">
    <Textarea {...props} ref={field} value={value} maxLength={maxLength} readOnly={readOnly} disabled={disabled || voice.isRecording} onChange={event => onValueChange(maxLength === undefined ? event.target.value : event.target.value.slice(0, maxLength))}/>
    {voice.isSupported && !readOnly && !voice.isRecording && <div className="flex justify-end"><Button type="button" size="icon" variant="ghost" className="h-11 w-11 shrink-0" disabled={disabled} aria-label={`Dictate ${speechLabel}`} onClick={() => { setError(''); field.current?.blur(); voice.startRecording(); }}><Mic size={18} aria-hidden="true"/></Button></div>}
    <VoiceInputFeedback {...voice} onStop={voice.stopRecording} onCancel={voice.cancelRecording}/>
    {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
  </div>;
}
