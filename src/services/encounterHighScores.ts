import { supabase } from '@/integrations/supabase/client';
import type { MiniGameResult } from '@/types/astralEncounters';
import type { ActiveGame } from '@/components/astral-encounters/GameSession';

export type GameDifficulty = 'easy' | 'medium' | 'hard';
export type GameScoreRun = { id: string; encounterId: string; game: ActiveGame; difficulty: GameDifficulty; score: number; accuracy: number };
export type GameScoreRow = { rank: number; player_label: string; score: number; accuracy: number; is_you: boolean; run_id?: string; played_at?: string };
const games = new Set(['word_rush','word_connect','number_merge','energy_beam','tap_sequence','orb_match','galactic_match','astral_frequency','eclipse_timing','starfall_dodge','soul_serpent']);
const queueKey = (user: string) => `cosmiq:game-scores:${user}`;
export type ScoreBoard = 'everyone' | 'personal';
const cacheKey = (user: string, game: ActiveGame, difficulty: GameDifficulty, board: ScoreBoard) => `${queueKey(user)}:${game}:${difficulty}:${board}`;
export const scoreUnit = (game: ActiveGame) => game === 'starfall_dodge' ? 'crystals' : 'points';
export function gameScore(game: ActiveGame, result: MiniGameResult): number {
  // Use actual play points, not capped level counts or the hidden survival clock.
  const value = game === 'starfall_dodge' ? result.gameStats?.itemsCollected : result.gameStats?.score ?? result.highScoreValue;
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(100000000, Math.max(0, Math.floor(value))) : 0;
}
function isRun(v: unknown): v is GameScoreRun {
  if (!v || typeof v !== 'object') return false;
  const r=v as GameScoreRun;
  return typeof r.id==='string' && typeof r.encounterId==='string' && games.has(r.game) && ['easy','medium','hard'].includes(r.difficulty)
    && Number.isInteger(r.score) && r.score>=0 && r.score<=100000000 && Number.isInteger(r.accuracy) && r.accuracy>=0 && r.accuracy<=100;
}
export function pendingGameScores(user: string): GameScoreRun[] {
  try { const value:unknown=JSON.parse(localStorage.getItem(queueKey(user))||'[]'); return Array.isArray(value) ? value.filter(isRun) : []; } catch { return []; }
}
export function queueGameScore(user: string, run: GameScoreRun): boolean {
  if (!isRun(run)) return false;
  try { localStorage.setItem(queueKey(user),JSON.stringify([...pendingGameScores(user).filter(r=>r.id!==run.id),run].slice(-100))); return true; } catch { return false; }
}
function acknowledgeScore(user:string,id:string) {
  try {localStorage.setItem(queueKey(user),JSON.stringify(pendingGameScores(user).filter(r=>r.id!==id)));} catch { /* The same receipt can safely retry. */ }
}
const rpc = (name: string,args: Record<string,unknown>) => (supabase.rpc as unknown as (name:string,args:Record<string,unknown>) => Promise<{data:unknown;error:{message:string}|null}>)(name,args);
async function submitRun(user:string,run:GameScoreRun) {
  const {error}=await rpc('submit_cosmiq_game_score',{p_run_id:run.id,p_encounter_id:run.encounterId,p_game:run.game,p_difficulty:run.difficulty,p_score:run.score,p_accuracy:run.accuracy});
  if(error) throw new Error(error.message);
  acknowledgeScore(user,run.id);
}
export async function syncGameScores(user:string,current:GameScoreRun):Promise<{ recovery: Promise<boolean> }> {
  await submitRun(user,current);
  // Recover older offline runs without delaying this round's leaderboard.
  const recovery = (async () => {
    let recovered = false;
    for(const run of pendingGameScores(user).filter(r=>r.id!==current.id)) {
      try {await submitRun(user,run); recovered = true;} catch {break;}
    }
    return recovered;
  })();
  return { recovery };
}

function rows(value:unknown): GameScoreRow[] {
  if(!Array.isArray(value)) return [];
  return value.filter((r):r is GameScoreRow => r && Number.isInteger(r.rank) && r.rank>=1 && r.rank<=10 && typeof r.player_label==='string'
    && Number.isInteger(r.score) && r.score>=0 && typeof r.is_you==='boolean' && Number.isInteger(r.accuracy)).slice(0,10);
}
export function cachedGameScores(user:string,game:ActiveGame,difficulty:GameDifficulty,board:ScoreBoard):GameScoreRow[] {
  try{return rows(JSON.parse(localStorage.getItem(cacheKey(user,game,difficulty,board))||'[]'));}catch{return [];}
}
export async function fetchGameScores(user:string,game:ActiveGame,difficulty:GameDifficulty,board:ScoreBoard):Promise<GameScoreRow[]> {
  const {data,error}=await rpc(board==='personal'?'get_cosmiq_personal_top_ten':'get_cosmiq_game_top_ten',{p_game:game,p_difficulty:difficulty});
  if(error) throw new Error(error.message);
  const result=rows(data);
  try{localStorage.setItem(cacheKey(user,game,difficulty,board),JSON.stringify(result));}catch{/* Optional offline cache. */}
  return result;
}
