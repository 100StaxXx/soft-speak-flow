import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BoardCompleteCelebration } from './components/astral-encounters/BoardCompleteCelebration';
import { withGameSession } from './components/astral-encounters/GameSession';
import { EnergyBeamGame } from './components/astral-encounters/EnergyBeamGame';
import { AstralFrequencyGame } from './components/astral-encounters/AstralFrequencyGame';
import { WordRushGame, WordConnectGame } from './components/astral-encounters/WordGames';
import { GalacticMatchGame } from './components/astral-encounters/GalacticMatchGame';
import { FinishRunButton } from './components/astral-encounters/FinishRunButton';
import type { MiniGameResult } from './types/astralEncounters';
import './index.css';

const Celebration = withGameSession(function CelebrationFixture() {
  const [level, setLevel] = useState(2);
  return <div className="flex flex-1 min-h-0 flex-col gap-3 p-3">
    <div className="flex justify-between rounded-xl bg-slate-950/75 p-3 text-sm"><strong>Board {level}</strong><span>♥ ♥ ♥ ♥</span><span>Score: {171 + (level-2)*90}</span></div>
    <div className="relative flex-1 min-h-0">
      <BoardCompleteCelebration level={level} pairs={3} bonus={15*level} score={171+(level-2)*90} perfect onContinue={() => setLevel(level+1)} />
    </div>
    <FinishRunButton onFinish={() => setLevel(2)} />
  </div>;
}, 'galactic_match');

const games = { Celebration, 'Galactic Match': GalacticMatchGame, 'Word Rush': WordRushGame, 'Word Connect': WordConnectGame, 'Energy Beam': EnergyBeamGame, 'Astral Frequency': AstralFrequencyGame };
function Preview() {
  const [selection,setSelection]=useState<keyof typeof games>('Celebration');
  const [result,setResult]=useState<MiniGameResult|null>(null);
  const [run,setRun]=useState(0);
  const Game=games[selection];
  return <main className="mx-auto flex h-dvh max-w-lg flex-col gap-2 p-2 text-white">
    <label className="flex items-center justify-between gap-3 text-xs text-slate-300">Arcade preview
      <select aria-label="Preview game" className="rounded-lg bg-slate-800 p-2 text-white" value={selection} onChange={e=>{setSelection(e.target.value as keyof typeof games);setResult(null);}}>
        {Object.keys(games).map(name=><option key={name}>{name}</option>)}
      </select>
    </label>
    <div className="min-h-0 flex-1">{result ? <div className="flex h-full flex-col items-center justify-center gap-4"><h1>Run finished</h1><p>Score: {result.gameStats?.score ?? result.highScoreValue}</p><button className="rounded-xl bg-amber-200 px-6 py-3 text-slate-900" onClick={()=>{setResult(null);setRun(run+1);}}>Play again</button></div> : <Game key={selection+run} companionStats={{mind:50,body:50,soul:50}} difficulty="easy" compact isPractice={false} onComplete={setResult}/>}</div>
  </main>;
}
if (import.meta.env.DEV) createRoot(document.getElementById('root')!).render(<Preview/>);
