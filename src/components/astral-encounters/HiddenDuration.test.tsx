import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GAME_DETAILS, type ActiveGame } from './GameSession';
import { GameInstructionsOverlay } from './GameInstructionsOverlay';
import { EncounterGamePicker } from './EncounterGamePicker';
import { RESIST_RANDOM_MINIGAME_POOL } from '@/types/astralEncounters';
import { GameHUD } from './GameHUD';

afterEach(cleanup);
const durationText = /\b\d+[- ]seconds?\b|\b\d+s(?:\s|$)|no time limit|time remaining|at your pace/i;
describe('current arcade presentation', () => {
  it.each((Object.keys(GAME_DETAILS) as ActiveGame[]).filter(game => !['word_rush','word_connect','astral_frequency','energy_beam'].includes(game)))('explains %s with its objective', game => {
    const view=render(<GameInstructionsOverlay gameType={game} onReady={vi.fn()}/>);
    expect(view.container.textContent).not.toMatch(durationText);
    expect(screen.getByRole('button', {name:/Ready/})).toBeInTheDocument();
  });
  it('offers the seven active games while keeping shelved games out of the picker', () => {
    const view=render(<EncounterGamePicker onSelect={vi.fn()} onFinish={vi.fn()} lastResult={null} saved/>);
    expect(screen.getAllByRole('button',{name:/^Play /})).toHaveLength(7);
    expect(view.container.textContent).not.toMatch(durationText);
    for (const game of RESIST_RANDOM_MINIGAME_POOL as ActiveGame[]) expect(screen.getByRole('button',{name:`Play ${GAME_DETAILS[game][0]}`})).toBeInTheDocument();
    for (const game of ['orb_match','eclipse_timing','starfall_dodge','soul_serpent'] as ActiveGame[]) expect(screen.queryByRole('button',{name:`Play ${GAME_DETAILS[game][0]}`})).not.toBeInTheDocument();
  });
  it.each(['word_rush','word_connect'] as const)('explains the three-minute %s run', game => {
    const view=render(<GameInstructionsOverlay gameType={game} onReady={vi.fn()}/>);
    expect(view.container.textContent).toMatch(/3[- ]minutes?/);
    expect(view.container.textContent).not.toMatch(/90[- ]seconds?|60[- ]seconds?/);
  });
  it.each(['energy_beam','astral_frequency'] as const)('explains how to bank an endless %s run', game => {
    const view=render(<GameInstructionsOverlay gameType={game} onReady={vi.fn()}/>);
    expect(view.container.textContent).toMatch(/No time limit/);
    expect(view.container.textContent).toMatch(/Finish any time to bank/);
    expect(view.container.textContent).not.toMatch(/60[- ]seconds?|time remaining/i);
  });
  it.each([true,false])('hides countdown text and timer bars in the HUD (compact=%s)', compact => {
    const view=render(<GameHUD title="Test game" timeLeft={12} totalTime={60} score={5} compact={compact}/>);
    expect(view.container.textContent).not.toMatch(/12|60|Time/i);
    expect(view.container.querySelector('[style*="width"]')).toBeNull();
    expect(screen.getByText('5')).toBeInTheDocument();
  });
});
