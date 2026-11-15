import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {beforeEach, describe, expect, it, vi} from 'vitest';
import {GameHighScoreScreen} from './GameHighScoreScreen';
const {sync,fetch,cached}=vi.hoisted(()=>({sync:vi.fn(),fetch:vi.fn(),cached:vi.fn()}));
vi.mock('@/services/encounterHighScores',async importOriginal=>({...await importOriginal<object>(),syncGameScores:sync,fetchGameScores:fetch,cachedGameScores:cached}));
const run={id:'current',encounterId:'enc',game:'galactic_match' as const,difficulty:'easy' as const,score:456,accuracy:100};
const rows=Array.from({length:10},(_,i)=>({rank:i+1,player_label:`Traveler ${i}`,score:1000-i*100,accuracy:100,is_you:i===2,run_id:i===2?'current':`old-${i}`,played_at:'2026-10-18T10:00:00Z'}));
describe('two game high score boards',()=>{
 beforeEach(()=>{vi.clearAllMocks();cached.mockReturnValue([]);sync.mockResolvedValue({recovery:Promise.resolve(false)});fetch.mockResolvedValue(rows);});
 it('shows ten players, then ten personal runs with the current run highlighted',async()=>{
  render(<GameHighScoreScreen userId="u" run={run} savedLocally onContinue={vi.fn()}/>);
  const global=await screen.findByRole('list',{name:'Everyone’s top 10'});expect(within(global).getAllByRole('listitem')).toHaveLength(10);expect(within(global).getByText('You')).toBeVisible();
  fireEvent.click(screen.getByRole('tab',{name:'My Best Runs'}));
  const personal=await screen.findByRole('list',{name:'My top 10 runs'});await waitFor(()=>expect(fetch).toHaveBeenLastCalledWith('u','galactic_match','easy','personal'));
  expect(within(personal).getAllByRole('listitem')).toHaveLength(10);expect(within(personal).getByText('This run')).toBeVisible();
  fireEvent.keyDown(screen.getByRole('tab',{name:'My Best Runs'}),{key:'ArrowLeft'});expect(screen.getByRole('tab',{name:'Everyone'})).toHaveAttribute('aria-selected','true');
 });
 it('allows continuing immediately even while the network is unavailable',async()=>{
  sync.mockRejectedValue(new Error('offline'));const next=vi.fn();
  render(<GameHighScoreScreen userId="u" run={run} savedLocally onContinue={next}/>);
  expect(await screen.findByText(/saved on this device/)).toBeVisible();fireEvent.click(screen.getByRole('button',{name:'Continue'}));expect(next).toHaveBeenCalledOnce();
  sync.mockResolvedValue({recovery:Promise.resolve(false)});fireEvent.click(screen.getByRole('button',{name:'Retry scores'}));expect(await screen.findByRole('list')).toBeVisible();
 });
 it('distinguishes a saved score from a failed rankings refresh',async()=>{
  fetch.mockRejectedValue(new Error('offline'));
  render(<GameHighScoreScreen userId="u" run={run} savedLocally onContinue={vi.fn()}/>);
  expect(await screen.findByText(/Your score is saved/)).toBeVisible();
 });
 it('refreshes the list again when older offline scores recover',async()=>{
  sync.mockResolvedValue({recovery:Promise.resolve(true)});
  render(<GameHighScoreScreen userId="u" run={run} savedLocally onContinue={vi.fn()}/>);
  await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 });
});
