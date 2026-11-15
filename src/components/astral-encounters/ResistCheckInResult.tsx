import './encounterMenus.css';
import { motion, useReducedMotion } from 'framer-motion';
import { Heart, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface ResistCheckInResultProps {
  resisted: boolean;
  xpEarned: number;
  xpCapApplied?: boolean;
  onClose: () => void;
}

/** Habit progress is the player's check-in, never a grade on the preceding game. */
export function ResistCheckInResult({ resisted, xpEarned, xpCapApplied, onClose }: ResistCheckInResultProps) {
  const reduceMotion = useReducedMotion();
  const Icon = resisted ? ShieldCheck : Heart;
  return (
    <section aria-label="Resist check-in result" className="story-menu encounter-menu relative overflow-hidden px-6 py-7 text-center">
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${resisted ? 'bg-emerald-400/5' : 'bg-violet-400/5'}`} />
      <motion.div className={`relative mx-auto mb-5 grid h-20 w-20 place-items-center rounded-full border ${resisted ? 'border-emerald-200/30 bg-emerald-300/10 text-emerald-200' : 'border-violet-200/30 bg-violet-300/10 text-violet-200'}`}
        initial={reduceMotion ? false : { scale: .8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', duration: .5 }}>
        <Icon className="h-9 w-9" aria-hidden="true" />
      </motion.div>
      <h2 className="story-title relative text-3xl">{resisted ? 'Urge resisted' : 'Check-in saved'}</h2>
      <p className="relative mt-3 text-sm leading-relaxed text-slate-300">
        {resisted ? 'You got through the urge. That is your success, whatever happened in the game.' : 'Not this time. Thank you for checking in honestly. You can take another pause whenever you need one.'}
      </p>
      <p role="status" className="story-panel relative mt-5 p-4 text-sm leading-relaxed">
        {resisted ? 'Your resisted count and habit progress have been saved.' : 'Your check-in is recorded. It does not add to your resisted count.'}
      </p>
      {resisted && <div className="relative mt-5">
        {xpEarned > 0 && <p className="flex items-center justify-center gap-2 text-xl font-bold text-emerald-200"><Sparkles className="h-5 w-5" aria-hidden="true" />+{xpEarned} XP</p>}
        {xpCapApplied && <p className="mt-2 text-xs leading-relaxed text-slate-300">Daily XP limit reached. Your successful Resist still counts.</p>}
      </div>}
      <p className="relative mt-5 text-xs text-slate-400">Your game scores stay on the leaderboards.</p>
      <Button onClick={onClose} className="story-action relative mt-6 min-h-12 w-full">Continue</Button>
    </section>
  );
}
