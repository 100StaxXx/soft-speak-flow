import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { globalAudio } from '@/utils/globalAudio';

const voice = registerPlugin<{
  speakReply(options: {text: string; language: string}): Promise<{finished: boolean}>;
  stopReply(): Promise<void>;
}>('NativeVoiceInput');

type Turn = {speaker: string; text: string};

export function useAgendaReplyVoice(enabled: boolean, turn?: Turn) {
  const [speaking, setSpeaking] = useState(false);
  const played = useRef<Turn>();
  const cancel = useRef<() => void>();
  const stop = useCallback(() => {
    const current = cancel.current;
    cancel.current = undefined;
    current?.();
    setSpeaking(false);
  }, []);

  useEffect(() => {
    if (!enabled || turn?.speaker !== 'Companion' || played.current === turn || document.hidden || globalAudio.getMuted()) return;
    played.current = turn;
    const native = Capacitor.isPluginAvailable('NativeVoiceInput');
    if (!native && (!window.speechSynthesis || !window.SpeechSynthesisUtterance)) return;
    let active = true;
    const finish = () => {
      if (!active) return;
      cancel.current = undefined;
      setSpeaking(false);
    };
    const language = navigator.language || 'en-US';
    setSpeaking(true);
    if (native) {
      cancel.current = () => { void voice.stopReply().catch(() => {}); };
      void voice.speakReply({text: turn.text, language}).then(finish, finish);
    } else {
      const utterance = new SpeechSynthesisUtterance(turn.text);
      utterance.lang = language;
      utterance.onend = utterance.onerror = finish;
      cancel.current = () => window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    }
    const onVisibility = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', onVisibility);
    const unsubscribe = globalAudio.subscribe(muted => { if (muted) stop(); });
    return () => {
      active = false;
      stop();
      unsubscribe();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [enabled, turn, stop]);
  return {speaking, stop};
}
