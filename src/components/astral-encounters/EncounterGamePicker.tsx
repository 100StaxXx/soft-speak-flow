import { RESIST_RANDOM_MINIGAME_POOL } from '@/types/astralEncounters';
import { GameScenery } from './GameScenery';
import { ArrowRight, Check, Gamepad2 } from 'lucide-react';
import { GAME_DETAILS, type ActiveGame } from './GameSession';
import { Button } from '@/components/ui/button';
import type { MiniGameResult } from '@/types/astralEncounters';

const ART: Record<ActiveGame, string> = {
  word_rush: '⚡', word_connect: '✍️', number_merge: '🔢',
  energy_beam: '🚀', tap_sequence: '✨', orb_match: '🔮', galactic_match: '🃏',
  astral_frequency: '💎', eclipse_timing: '🎧', starfall_dodge: '☄️', soul_serpent: '🐍',
};
export function EncounterGamePicker({ onSelect, onFinish, lastResult, saved }: {
  onSelect: (game: ActiveGame) => void; onFinish: () => void;
  lastResult: { game: ActiveGame; result: MiniGameResult } | null; saved: boolean;
}) {
  return <div className="flex max-h-[85dvh] min-h-0 flex-col gap-4 p-5">
    <header className="shrink-0 space-y-2 pr-10">
      <Gamepad2 className="h-7 w-7 text-rose-300" aria-hidden="true" />
      <h2 className="text-2xl font-semibold">Choose your next game</h2>
      <p className="text-sm text-muted-foreground">Ready to return to your day? Finish and check in, or choose another round.</p>
      {lastResult && <p role="status" className="text-sm text-emerald-300"><Check className="mr-1 inline h-4 w-4" />{GAME_DETAILS[lastResult.game][0]} complete · {lastResult.result.accuracy}%</p>}
    </header>
    <Button className="min-h-12 w-full shrink-0" onClick={onFinish}>{saved ? 'Return to my day' : 'Finish & check in'}</Button>
    <div className="grid min-h-0 max-h-[48dvh] grid-cols-2 gap-3 overflow-y-auto overscroll-contain p-1" aria-label="All games">
      {(RESIST_RANDOM_MINIGAME_POOL as ActiveGame[]).map(game => <button key={game} type="button"
        data-game={game} onClick={() => onSelect(game)} aria-label={`Play ${GAME_DETAILS[game][0]}`}
        className="cosmiq-game-card cosmiq-arcade-theme min-h-28 rounded-2xl border border-white/20 bg-slate-900 p-3 text-left text-slate-50 transition-colors hover:border-rose-300/70 hover:bg-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-rose-300">
        <div className="cosmiq-game-card-art"><GameScenery game={game} miniature /><span aria-hidden="true">{ART[game]}</span><ArrowRight className="h-4 w-4" aria-hidden="true" /></div>
        <span className="block text-sm font-semibold">{GAME_DETAILS[game][0]}</span>
        <span className="mt-1 block text-xs text-slate-300">{GAME_DETAILS[game][1]}</span>
      </button>)}
    </div>

  </div>;
}
