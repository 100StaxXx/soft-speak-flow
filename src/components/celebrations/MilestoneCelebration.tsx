import { loadLevelRecap } from '@/services/levelRecap';
import type { LevelRecap } from '@/lib/levelRecap';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Sparkles, Trophy, X, ArrowUp, Star, RotateCcw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useCelebration } from '@/contexts/CelebrationContext';
import { milestoneCelebrations, type MilestoneCelebration as Milestone } from '@/lib/milestoneCelebrations';
import { playMilestoneSound } from '@/utils/milestoneSound';
import './milestoneCelebration.css';

export function MilestoneCelebrationView({ event, onClose }: { event: Milestone; onClose: () => void }) {
  const [imageFailed, setImageFailed] = useState(false);
  const faceRef = useRef<HTMLDivElement>(null);
  const hasFlipped = useRef(false);
  const [flipped, setFlipped] = useState(false);
  const [recap, setRecap] = useState<LevelRecap | undefined>(event.recap);
  const [recapError, setRecapError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (hasFlipped.current) faceRef.current?.focus({ preventScroll: true });
    hasFlipped.current = true;
  }, [flipped]);
  useEffect(() => {
    if (!flipped || recap || !event.recapReference) return;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 8000);
    setRecapError(false);
    let active = true;
    void loadLevelRecap(event.userId, event.recapReference, controller.signal)
      .then(result => { if (active) setRecap(result); })
      .catch(() => { if (active) setRecapError(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; controller.abort(); window.clearTimeout(timeout); };
  }, [flipped, recap, event.recapReference, event.userId, retry]);
  useEffect(() => {
    let stop: (() => void) | undefined;
    const timer = window.setTimeout(() => { stop = playMilestoneSound(); }, 180);
    return () => { window.clearTimeout(timer); stop?.(); };
  }, []);
  const hasRecap = Boolean(event.recap || event.recapReference);
  const isLevel = event.kind === 'level';
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="milestone-backdrop" />
        <Dialog.Content className="milestone-scene" data-milestone-celebration onPointerDownOutside={e => e.preventDefault()}>
          <div className="milestone-stars" aria-hidden="true">
            {Array.from({ length: 20 }, (_, i) => <span key={i} style={{ left: `${(i * 37 + 7) % 100}%`, top: `${(i * 19 + 11) % 100}%`, animationDelay: `${i * 0.06}s` }}>✦</span>)}
          </div>
          <Dialog.Close className="milestone-close" aria-label="Close celebration"><X size={22} /></Dialog.Close>
          <div ref={faceRef} tabIndex={-1} key={flipped ? 'back' : 'front'} className={flipped ? 'milestone-card-face milestone-card-back' : 'milestone-card-face'}>
          {flipped ? <>
            <p className="milestone-eyebrow"><Sparkles size={16} /> YOUR PROGRESS</p>
            <div className="milestone-recap-medal" aria-hidden="true"><Trophy size={46} strokeWidth={1.3} /></div>
            <Dialog.Title className="milestone-recap-title">{(event.level ?? 0) - (event.previousLevel ?? 0) > 1 ? `Levels ${event.previousLevel}-${event.level! - 1} clear` : `Level ${event.previousLevel} clear`}</Dialog.Title>
            <Dialog.Description className={recap?.activeDays ? 'milestone-recap-days' : 'sr-only'}>{recap?.activeDays ? `${recap.activeDays} active ${recap.activeDays === 1 ? 'day' : 'days'}` : 'Your level recap'}</Dialog.Description>
            <div className="milestone-scorecard" aria-live="polite" aria-busy={!recap && !recapError}>
              {recap ? <>
                {recap.stats.map(stat => <div className="milestone-score-row" key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></div>)}
                <div className="milestone-score-total"><span>XP earned</span><strong>+{recap.xp}</strong></div>
              </> : recapError ? <p>Recap unavailable.<button className="milestone-flip" onClick={() => setRetry(value => value + 1)}>Try again</button></p> : <p>Gathering your highlights…</p>}
            </div>
            <button className="milestone-flip" onClick={() => setFlipped(false)}><RotateCcw size={16} /> Back to celebration</button>
          </> : <>
          <p className="milestone-eyebrow"><Sparkles size={16} /> {isLevel ? 'A little effort. A lasting change.' : 'You followed through.'}</p>
          <div className="milestone-emblem" aria-hidden="true">
            <div className="milestone-orbit" /><div className="milestone-orbit milestone-orbit-second" />
            {isLevel && event.imageUrl && !imageFailed
              ? <img src={event.imageUrl} alt="" onError={() => setImageFailed(true)} />
              : isLevel ? <Star size={76} strokeWidth={1} /> : <Trophy size={76} strokeWidth={1} />}
            <span className="milestone-seal"><Sparkles size={20} /></span>
          </div>
          <p className="milestone-kicker">{isLevel ? 'COMPANION LEVEL UP' : 'CAMPAIGN COMPLETE'}</p>
          <Dialog.Title className="milestone-title">{isLevel ? <>Level <span>{event.level}</span></> : 'You made it.'}</Dialog.Title>
          {isLevel ? <div className="milestone-progress" aria-label={`Level ${event.previousLevel} to level ${event.level}`}><span>{event.previousLevel}</span><div><i /></div><ArrowUp size={17} /><strong>{event.level}</strong></div> : <p className="milestone-campaign-name">{event.title}</p>}
          <Dialog.Description className="milestone-description">{event.description}</Dialog.Description>
          {event.unlockMessage && <p className="milestone-unlock"><Sparkles size={19} /><span>{event.unlockMessage}<small>Visit Companion when you’re ready.</small></span></p>}
          {isLevel && hasRecap && <button className="milestone-flip" onClick={() => setFlipped(true)}><RotateCcw size={16} /> View recap</button>}
          </>}
          </div>
          <button className="milestone-continue" onClick={onClose} autoFocus>{isLevel ? 'Onward, together' : 'Carry this forward'} <span aria-hidden="true">✦</span></button>
          <p className="milestone-footnote">{isLevel ? 'Every small step brought you here.' : 'Take a moment. This was worth the effort.'}</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function GlobalMilestoneCelebration() {
  const { user } = useAuth();
  const { isEvolutionInProgress } = useCelebration();
  const queue = useSyncExternalStore(milestoneCelebrations.subscribe, milestoneCelebrations.getSnapshot);
  const [busy, setBusy] = useState(true);
  useEffect(() => { milestoneCelebrations.retainUser(user?.id); }, [user?.id, queue]);
  useEffect(() => {
    const check = () => {
      const editing = document.activeElement?.matches('input, textarea, [contenteditable="true"]');
      setBusy(document.hidden || Boolean(editing) || Boolean(document.querySelector('[role="dialog"]:not([data-milestone-celebration]), [role="alertdialog"], [data-blocking-celebration]')));
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(document.body, { childList: true, subtree: true });
    document.addEventListener('visibilitychange', check);
    document.addEventListener('focusin', check);
    document.addEventListener('focusout', check);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', check);
      document.removeEventListener('focusin', check);
      document.removeEventListener('focusout', check);
    };
  }, []);
  const event = queue.find(item => item.userId === user?.id);
  if (!event || busy || isEvolutionInProgress) return null;
  return <MilestoneCelebrationView key={`${event.userId}:${event.id}`} event={event} onClose={() => milestoneCelebrations.dismiss(event.userId, event.id)} />;
}
