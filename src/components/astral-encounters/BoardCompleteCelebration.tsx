import { ArrowRight, Sparkles, Trophy } from 'lucide-react';
import './boardCompleteCelebration.css';

export function BoardCompleteCelebration({ level, pairs, bonus, score, perfect, onContinue }: {
  level: number; pairs: number; bonus: number; score: number; perfect: boolean; onContinue: () => void;
}) {
  return <div className="board-clear-overlay" role="status" aria-live="polite">
    <div className="board-clear-card">
      <div className="board-clear-emblem" aria-hidden="true"><Trophy /><Sparkles /></div>
      <p className="board-clear-kicker">{perfect ? 'Flawless memory' : 'Constellation cleared'}</p>
      <h2>Level {level} Complete!</h2>
      <dl className="board-clear-stats">
        <div><dt>Pairs</dt><dd>{pairs}</dd></div>
        <div><dt>Bonus</dt><dd>+{bonus}</dd></div>
        <div><dt>Total score</dt><dd>{score.toLocaleString()}</dd></div>
      </dl>
      <button type="button" onClick={onContinue}>Continue <ArrowRight aria-hidden="true" size={18} /></button>
    </div>
  </div>;
}
