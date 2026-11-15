import words from '@/data/arcade/english-words.txt?raw';
import { loadWordDictionary } from './wordDictionary';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSessionProvider } from './GameSession';
import { WordRushGame, WordConnectGame } from './WordGames';
import { NumberMergeGame } from './NumberMergeGame';
import { WORD_PUZZLES } from './wordPuzzles';
import * as mergeEngine from './numberMergeEngine';
vi.mock('./useEncounterMusic', () => ({ useEncounterMusic: vi.fn() }));
const props = { companionStats:{mind:50,body:50,soul:50}, difficulty:'easy' as const, onComplete:vi.fn() };
const advance = (ms:number) => act(() => { vi.advanceTimersByTime(ms); });
const type = (word:string) => { for (const key of word) fireEvent.keyDown(window,{key}); };
beforeEach(() => { vi.useFakeTimers(); props.onComplete.mockReset(); vi.spyOn(Math,'random').mockReturnValue(0); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('Word Rush', () => {
  it('allows exactly three skips without restoring time, losing lives, or awarding points', () => {
    render(<WordRushGame {...props}/>); advance(3000); advance(10000);
    for (let left=3;left>0;left--) fireEvent.click(screen.getByRole('button',{name:`Skip · ${left} left`}));
    expect(screen.getByRole('button',{name:'Skip · 0 left'})).toBeDisabled();
    expect(screen.getByRole('timer')).toHaveTextContent('2:50');
    expect(screen.getByText('♥ 3')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('The word was');
    advance(170000); expect(props.onComplete).toHaveBeenCalledTimes(1);
    expect(props.onComplete.mock.calls[0][0]).toMatchObject({gameStats:{score:0,puzzlesSolved:0,livesRemaining:3}});
  });
  it('keeps points earned before three wrong answers and ends exactly once', () => {
    const {container}=render(<WordRushGame {...props}/>); advance(3000);
    const word=WORD_PUZZLES.find(p=>p.clue===container.querySelector('.word-clue')?.textContent)!.word;
    type(word); fireEvent.click(screen.getByRole('button',{name:'Submit word'}));
    expect(screen.getByRole('status')).toHaveTextContent(word);
    const tile=screen.getAllByRole('button',{name:/Letter /})[0];
    for(let i=0;i<3;i++){ fireEvent.click(tile);fireEvent.click(screen.getByRole('button',{name:'Submit word'})); }
    expect(props.onComplete).toHaveBeenCalledTimes(1);
    expect(props.onComplete.mock.calls[0][0]).toMatchObject({endReason:'defeat',gameStats:{score:word.length*20,livesRemaining:0}});
    advance(120000);expect(props.onComplete).toHaveBeenCalledTimes(1);
  });
  it('counts only active time and finishes normally at its deadline', () => {
    render(<WordRushGame {...props}/>);advance(3000);advance(20000);
    fireEvent.click(screen.getByRole('button',{name:'Pause game'}));advance(120000);
    expect(props.onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!);
    advance(159999);expect(props.onComplete).not.toHaveBeenCalled();advance(1);
    expect(props.onComplete).toHaveBeenCalledTimes(1);
    expect(props.onComplete.mock.calls[0][0].endReason).toBeUndefined();
  });
});

describe('Word Connect', () => {
  it('pauses the whole-run clock and gives no new time when resuming', () => {
    render(<WordConnectGame {...props}/>);advance(3000);advance(40000);
    expect(screen.getByRole('timer')).toHaveTextContent('2:20');
    fireEvent.click(screen.getByRole('button',{name:'Pause game'}));advance(180000);
    expect(props.onComplete).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('dialog',{name:'Game paused'}).querySelector('button')!);
    advance(140000);expect(props.onComplete).toHaveBeenCalledTimes(1);
  });
  it('accepts repeated-letter words and bonus words once, advances boards without resetting the visible 3-minute timer', () => {
    render(<WordConnectGame {...props}/>);advance(3000);
    advance(20000);
    type('NO');fireEvent.click(screen.getByRole('button',{name:'Connect word'}));
    expect(screen.getByRole('status')).toHaveTextContent('bonus points');
    type('NO');fireEvent.click(screen.getByRole('button',{name:'Connect word'}));
    expect(screen.getByRole('status')).toHaveTextContent('already collected');
    for(const word of ['MOON','MONO','MOO']){type(word);fireEvent.click(screen.getByRole('button',{name:'Connect word'}));}
    fireEvent.click(screen.getByRole('button',{name:'Next board'}));
    expect(screen.getByText('BOARD 2')).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('2:40');
    advance(159999);expect(props.onComplete).not.toHaveBeenCalled();advance(1);
    expect(screen.getByRole('timer')).toHaveTextContent('0:00');
    expect(props.onComplete).toHaveBeenCalledTimes(1);
    expect(props.onComplete.mock.calls[0][0]).toMatchObject({gameStats:{score:290,puzzlesSolved:3}});
  });
  it('submits a drag once and supports tapping when pointer movement is unavailable', () => {
    vi.stubGlobal('PointerEvent', MouseEvent);
    const {container}=render(<WordConnectGame {...props}/>);advance(3000);
    const ring=container.querySelector('.word-ring')!;
    const buttons=Array.from(ring.querySelectorAll('button')); const remaining=[...buttons];
    const path=[...'MOON'].map(letter=>{const index=remaining.findIndex(b=>b.textContent===letter);return remaining.splice(index,1)[0];});
    const original=document.elementFromPoint;
    Object.defineProperty(document,'elementFromPoint',{configurable:true,value:vi.fn()});
    try {
      fireEvent.pointerDown(path[0],{pointerId:1});
      for(const target of path.slice(1)){vi.mocked(document.elementFromPoint).mockReturnValue(target);fireEvent.pointerMove(ring,{pointerId:1,clientX:100,clientY:100});}
      fireEvent.pointerUp(ring,{pointerId:1});
      expect(screen.getByRole('status')).toHaveTextContent('MOON · +80');
      fireEvent.pointerUp(ring,{pointerId:1});
      expect(screen.getByRole('status')).toHaveTextContent('MOON · +80');
      type('MOO');fireEvent.click(screen.getByRole('button',{name:'Connect word'}));
      expect(screen.getByRole('status')).toHaveTextContent('MOO');
    } finally {Object.defineProperty(document,'elementFromPoint',{configurable:true,value:original});}
  });
});

describe('Number Merge', () => {
  it('does not spawn on an invalid swipe, scores valid merges, and finishes voluntarily', () => {
    render(<NumberMergeGame {...props}/>);advance(3000);
    fireEvent.click(screen.getByRole('button',{name:'Move up'}));
    expect(screen.getAllByLabelText(/: empty$/)).toHaveLength(14);
    fireEvent.keyDown(window,{key:'ArrowLeft'});
    expect(screen.getByLabelText('Row 1, column 1: 4')).toBeInTheDocument();
    expect(screen.getAllByLabelText(/: empty$/)).toHaveLength(14);
    fireEvent.click(screen.getByRole('button',{name:'Finish run & see scores'}));
    expect(props.onComplete.mock.calls[0][0]).toMatchObject({gameStats:{score:4}});
  });
  it('ends on a genuine dead board and ignores later movement', () => {
    vi.spyOn(mergeEngine,'newMergeBoard').mockReturnValue([2,4,2,4,4,2,4,2,2,4,2,4,4,2,4,2]);
    render(<NumberMergeGame {...props}/>);advance(3000);
    fireEvent.click(screen.getByRole('button',{name:'Move left'}));
    expect(props.onComplete.mock.calls[0][0]).toMatchObject({endReason:'defeat'});
    fireEvent.keyDown(window,{key:'ArrowDown'});advance(30000);
    expect(props.onComplete).toHaveBeenCalledTimes(1);
  });
});

for(const [name,Game] of [['Word Rush',WordRushGame],['Word Connect',WordConnectGame],['Number Merge',NumberMergeGame]] as const){
 it(`${name} ends once when shared health runs out while paused`,()=>{
  const content=<Game {...props}/>;const view=render(<GameSessionProvider>{content}</GameSessionProvider>);advance(3000);
  fireEvent.click(screen.getByRole('button',{name:'Pause game'}));
  view.rerender(<GameSessionProvider defeated>{content}</GameSessionProvider>);
  expect(props.onComplete.mock.calls[0][0]).toMatchObject({endReason:'defeat'});
  advance(60000);expect(props.onComplete).toHaveBeenCalledTimes(1);
  view.unmount();expect(vi.getTimerCount()).toBe(0);
 });
 it(`${name} bounds practice and hides the score-banking button`,()=>{
  render(<Game {...props} isPractice maxTimer={30}/>);advance(3000);advance(30000);
  expect(props.onComplete).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button',{name:'Finish run & see scores'})).not.toBeInTheDocument();
 });
}

beforeAll(async () => { vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ok: true, text: async () => words})); await loadWordDictionary(); vi.unstubAllGlobals(); });
