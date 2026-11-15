import './encounterMenus.css';
import { useEffect, useState } from 'react';
import { Trophy, Crown, ArrowRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { GAME_DETAILS } from './GameSession';
import { cachedGameScores, fetchGameScores, scoreUnit, syncGameScores, type GameScoreRun, type ScoreBoard } from '@/services/encounterHighScores';

export function GameHighScoreScreen({userId,run,savedLocally,onContinue}: {
  userId:string; run:GameScoreRun; savedLocally:boolean; onContinue:()=>void;
}) {
  const [board,setBoard]=useState<ScoreBoard>('everyone');
  const [entries,setEntries]=useState(()=>cachedGameScores(userId,run.game,run.difficulty,board));
  const [status,setStatus]=useState<'loading'|'ready'|'offline'>('loading');
  const [attempt,setAttempt]=useState(0);
  const [scoreSaved,setScoreSaved]=useState(false);
  useEffect(()=>{
    let live=true;
    setEntries(cachedGameScores(userId,run.game,run.difficulty,board)); setStatus('loading');
    const timeout=setTimeout(()=>{if(live){live=false;setStatus('offline');}},8000);
    void (async()=>{
      try {
        const {recovery}=await syncGameScores(userId,run);
        if(live)setScoreSaved(true);
        const scores=await fetchGameScores(userId,run.game,run.difficulty,board);
        if(live){setEntries(scores);setStatus('ready');clearTimeout(timeout);}
        if(await recovery){
          const recoveredScores=await fetchGameScores(userId,run.game,run.difficulty,board);
          if(live)setEntries(recoveredScores);
        }
      }catch{if(live)setStatus('offline');}
      finally{clearTimeout(timeout);}
    })();
    const reconnect=()=>setAttempt(value=>value+1);
    window.addEventListener('online',reconnect);
    return ()=>{live=false;clearTimeout(timeout);window.removeEventListener('online',reconnect);};
  },[userId,run,board,attempt]);
  const unit=scoreUnit(run.game);
  return <section data-game={run.game} className="story-menu encounter-menu cosmiq-score-screen cosmiq-arcade-theme flex max-h-[85dvh] min-h-0 flex-col text-slate-100" aria-label="Game high scores">
    <header className="shrink-0 px-5 pb-4 pt-6">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-amber-300"><Trophy className="h-4 w-4"/>Round complete</div>
      <h2 className="story-title text-2xl">{GAME_DETAILS[run.game][0]}</h2>
      <p className="mt-2 flex items-baseline gap-2"><strong className="text-4xl tabular-nums tracking-tight text-white">{run.score.toLocaleString()}</strong><span className="text-sm text-slate-300">{unit}</span></p>
      <p className="mt-1 text-xs text-slate-400">Your latest run · <span className="capitalize">{run.difficulty}</span></p>
    </header>
    <div className="mx-4 grid shrink-0 grid-cols-2 gap-1 rounded-xl bg-white/5 p-1" role="tablist" aria-label="High score boards">
      {([['everyone','Everyone'],['personal','My Best Runs']] as const).map(([value,label])=><button key={value} type="button" role="tab" id={`scores-tab-${value}`} aria-selected={board===value} aria-controls="scores-board" tabIndex={board===value?0:-1} onKeyDown={event=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
        event.preventDefault();
        const next=event.key==='Home'?'everyone':event.key==='End'?'personal':board==='everyone'?'personal':'everyone';
        setBoard(next);document.getElementById(`scores-tab-${next}`)?.focus();
      }} onClick={()=>setBoard(value)} className={`min-h-11 rounded-lg px-2 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 ${board===value?'text-white shadow-sm':'text-slate-400 hover:bg-white/5'}`}>{label}</button>)}
    </div>
    <div id="scores-board" role="tabpanel" aria-labelledby={`scores-tab-${board}`} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-3" tabIndex={0}>
      <h3 className="mb-2 mt-4 flex items-center flex-wrap gap-2 text-sm font-semibold text-amber-200"><Crown className="h-4 w-4"/>Top 10<span className="ml-auto text-xs font-normal text-slate-400">{board==='everyone'?'Best score per player':'Your best runs'}</span></h3>
      {status==='loading' && <p role="status" className="mb-3 text-sm text-slate-400">Updating scores…</p>}
      {status==='offline' && <div role="status" className="mb-3 rounded-xl border border-amber-200/20 bg-amber-200/5 p-3 text-xs leading-relaxed text-amber-100">
        Rankings couldn’t refresh. {scoreSaved?'Your score is saved. Retry to refresh the rankings.':savedLocally?'Your run is saved on this device and can retry when you reconnect.':'Keep this screen open and retry to save your score.'} {entries.length>0?'Showing saved rankings.':''}
        <button type="button" onClick={()=>setAttempt(value=>value+1)} className="mt-2 flex min-h-10 items-center gap-2 font-semibold"><RefreshCw className="h-3 w-3"/>Retry scores</button>
      </div>}
      {entries.length>0 ? <ol className="space-y-1.5" aria-label={board==='everyone'?'Everyone’s top 10':'My top 10 runs'}>{entries.map(entry=>{
        const current=board==='personal' ? entry.run_id===run.id : entry.is_you;
        return <li key={entry.rank} className={`grid min-h-12 grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border px-3 py-2 ${current?'border-cyan-300/50 bg-cyan-300/10':'border-white/5 bg-white/[0.035]'}`}>
          <span className={`text-sm font-bold tabular-nums ${entry.rank<=3?'text-amber-300':'text-slate-500'}`}>{entry.rank}</span>
          <span className="min-w-0"><span className="block truncate text-sm font-medium">{board==='personal'?(current?'This run':`Run ${entry.rank}`):entry.is_you?'You':entry.player_label}</span>{board==='personal'&&entry.played_at&&<span className="block text-[10px] text-slate-400">{new Date(entry.played_at).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</span>}</span>
          <strong className={`text-sm tabular-nums ${current?'text-cyan-200':'text-white'}`}>{entry.score.toLocaleString()}</strong>
        </li>;
      })}</ol> : status==='ready' && <p className="rounded-xl border border-dashed border-white/15 p-5 text-center text-sm text-slate-400">The board is open. Your next score could lead the way.</p>}
      {status==='ready'&&entries.length>0&&entries.length<10&&<p className="mt-3 text-center text-xs text-slate-500">{10-entries.length} spots still open</p>}
    </div>
    <footer className="encounter-footer shrink-0 border-t p-4"><Button onClick={onContinue} className="story-action min-h-12 w-full gap-2">Continue<ArrowRight className="h-4 w-4"/></Button></footer>
  </section>;
}
