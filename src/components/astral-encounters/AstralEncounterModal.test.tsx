import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AstralEncounterModal } from './AstralEncounterModal';
import { getBundledCompanionImageFocalPoint } from '@/lib/companionImageFocal';

const passMock = vi.hoisted(() => vi.fn());
const closeMock = vi.hoisted(() => vi.fn());
const battleVsPropsSpy = vi.hoisted(() => vi.fn());
const resultPropsSpy = vi.hoisted(() => vi.fn());
const useCompanionMock = vi.hoisted(() => vi.fn());
const refetchCompanionMock = vi.hoisted(() => vi.fn());
const onCompleteMock = vi.hoisted(() =>
  vi.fn(async (_input: import('@/services/encounterCompletion').EncounterCompletionInput) => ({
    persisted: true,
    xpAwarded: 42,
    xpCapApplied: false,
  })),
);
const battleStateHookValue = vi.hoisted(() => ({
  battleState: {
    playerHP: 100,
    playerMaxHP: 100,
    adversaryHP: 0,
    adversaryMaxHP: 100,
    isPlayerDefeated: false,
    isAdversaryDefeated: false,
    playerHPPercent: 100,
    adversaryHPPercent: 0,
  },
  dealDamage: vi.fn(),
  resetBattle: vi.fn(),
  getResult: vi.fn(() => 'good'),
  tierAttackDamage: 10,
  damageEvents: [],
}));

vi.mock('framer-motion', () => {
  const passthrough = ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => {
    const {
      animate: _animate,
      exit: _exit,
      initial: _initial,
      layout: _layout,
      transition: _transition,
      variants: _variants,
      whileHover: _whileHover,
      whileTap: _whileTap,
      ...domProps
    } = props;

    return <div {...domProps}>{children}</div>;
  };

  const motionProxy = new Proxy(
    {},
    {
      get: () => passthrough,
    },
  );

  return {
    motion: motionProxy,
    AnimatePresence: ({ children }: React.PropsWithChildren) => <>{children}</>,
  };
});

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: null }),
}));

vi.mock('@/components/ui/dialog', () => ({
  DialogTitle: ({children}: React.PropsWithChildren) => <h2>{children}</h2>,
  DialogDescription: ({children}: React.PropsWithChildren) => <p>{children}</p>,
  Dialog: ({ open, children }: React.PropsWithChildren<{ open?: boolean }>) =>
    open ? <div data-testid="dialog-root">{children}</div> : null,
  DialogContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

vi.mock('@/components/ui/alert-dialog', () => ({
  AlertDialog: ({ children, open }: React.PropsWithChildren<{ open?: boolean }>) => open ? <div>{children}</div> : null,
  AlertDialogAction: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <button {...props}>{children}</button>
  ),
  AlertDialogCancel: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <button {...props}>{children}</button>
  ),
  AlertDialogContent: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDialogDescription: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDialogFooter: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDialogHeader: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
  AlertDialogTitle: ({ children }: React.PropsWithChildren) => <div>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) => (
    <button {...props}>{children}</button>
  ),
}));

vi.mock('./GameHighScoreScreen', () => ({ GameHighScoreScreen: ({onContinue}: {onContinue:()=>void}) => <button data-testid="scores-continue" onClick={onContinue}>Top 10 · Continue</button> }));

vi.mock('./BattleVSScreen', () => ({
  BattleVSScreen: (props: Record<string, unknown> & { onReady: () => void }) => {
    battleVsPropsSpy(props);
    return (
      <button data-testid="battle-vs-ready" onClick={props.onReady}>
        Battle VS
      </button>
    );
  },
}));

vi.mock('./EncounterResult', () => ({
  EncounterResultScreen: (props: Record<string, unknown>) => {
    resultPropsSpy(props);
    return <div data-testid="encounter-result-screen">Encounter Result</div>;
  },
}));

vi.mock('./GameInstructionsOverlay', () => ({
  GameInstructionsOverlay: ({ onReady }: { onReady: () => void }) => (
    <button data-testid="instructions-ready" onClick={onReady}>
      Instructions Ready
    </button>
  ),
}));

vi.mock('./PracticeRoundWrapper', () => ({
  PracticeRoundWrapper: ({ onPracticeComplete }: { onPracticeComplete: () => void }) => (
    <button data-testid="practice-complete" onClick={onPracticeComplete}>
      Practice Complete
    </button>
  ),
}));

vi.mock('./EnergyBeamGame', async () => {
  const { useGameState } = await import('./GameSession');
  return { EnergyBeamGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => { useGameState('playing'); return <><button data-testid="energy-beam-game" onClick={() => onComplete({success:true, accuracy:75, result:'good'})}>Finish round</button><button onClick={() => onComplete({success:false,accuracy:49,result:'fail',endReason:'defeat',highScoreValue:25})}>Lose final life</button></>; } };
});

vi.mock('./battle', () => ({
  BattleOverlay: ({ compact }: { compact?: boolean }) => <div data-testid="battle-header" data-compact={String(compact)} />,
  DamageNumberContainer: () => null,
}));

vi.mock('@/components/narrative/BossBattleIntro', () => ({
  BossBattleIntro: () => <div>Boss Intro</div>,
}));

vi.mock('@/components/skeletons', () => ({
  MiniGameSkeleton: () => <div>Loading Game</div>,
}));

vi.mock('./fullscreenGames', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./fullscreenGames')>();
  return { ...actual, isFullscreenEncounterGame: (game: import('@/types/astralEncounters').MiniGameType) => (['eclipse_timing', 'soul_serpent', 'word_rush', 'word_connect', 'number_merge', 'starfall_dodge'].includes(game)) && actual.isFullscreenEncounterGame(game) };
});

vi.mock('@/hooks/useCompanion', () => ({
  useCompanion: (...args: unknown[]) => useCompanionMock(...args),
}));

vi.mock('@/hooks/useAdversaryImage', () => ({
  useAdversaryImage: () => ({ imageUrl: '/adversaries/slumber-wraith.png' }),
}));

vi.mock('@/hooks/useBattleState', () => ({
  useBattleState: () => battleStateHookValue,
}));

vi.mock('@/utils/adversaryGenerator', () => ({
  calculateXPReward: () => 42,
}));

vi.mock('@/types/battleSystem', () => ({
  TIER_BATTLE_DURATION: {
    common: 0,
    uncommon: 0,
    rare: 0,
    epic: 0,
    legendary: 0,
  },
}));

const baseEncounter = {
  id: 'encounter-1',
  user_id: 'user-1',
  companion_id: 'companion-1',
  adversary_name: 'Slumber Wraith',
  adversary_theme: 'laziness',
  adversary_tier: 'uncommon',
  adversary_lore: null,
  mini_game_type: 'energy_beam',
  trigger_type: 'quest_milestone',
  trigger_source_id: null,
  result: null,
  accuracy_score: null,
  xp_earned: 0,
  essence_earned: null,
  stat_boost_type: null,
  stat_boost_amount: 0,
  phases_completed: 0,
  total_phases: 1,
  started_at: '2026-04-06T00:00:00.000Z',
  completed_at: null,
  retry_available_at: null,
  created_at: '2026-04-06T00:00:00.000Z',
};

const baseAdversary = {
  name: 'Slumber Wraith',
  theme: 'laziness',
  tier: 'uncommon',
  lore: 'Feeds on hesitation.',
  miniGameType: 'energy_beam',
  phases: 1,
  essenceName: 'Body',
  essenceDescription: 'Momentum over inertia.',
  statType: 'body',
  statBoost: 2,
} as const;

const baseCompanion = {
  id: 'companion-1',
  user_id: 'user-1',
  preset_id: 'fox',
  favorite_color: '#33cc66',
  spirit_animal: 'Fox',
  core_element: 'nature',
  story_tone: 'epic_adventure',
  current_stage: 1,
  current_xp: 14,
  current_image_url: '/companion-eggs/egg__t0_egg__normal__nature.png',
  current_image_focal_x: 0.12,
  current_image_focal_y: 0.34,
  initial_image_url: '/companion-eggs/egg__t0_egg__normal__nature.png',
  initial_image_focal_x: 0.5,
  initial_image_focal_y: 0.45,
  created_at: '2026-04-06T00:00:00.000Z',
  updated_at: '2026-04-06T00:00:00.000Z',
};

const renderModal = (companionOverrides: Record<string, unknown> = {}, encounterOverrides: Record<string, unknown> = {}, adversaryOverrides: Record<string, unknown> = {}) => {
  useCompanionMock.mockReturnValue({
    companion: {
      ...baseCompanion,
      ...companionOverrides,
    },
    refetch: refetchCompanionMock,
  });

  return render(
    <AstralEncounterModal
      open
      onOpenChange={closeMock}
      onPass={passMock}
      encounter={{...baseEncounter,...encounterOverrides}}
      adversary={{...baseAdversary,...adversaryOverrides}}
      onComplete={onCompleteMock}
    />,
  );
};

const getLastBattleProps = () => {
  const lastCall = battleVsPropsSpy.mock.calls.at(-1);
  expect(lastCall).toBeTruthy();
  return lastCall?.[0] as Record<string, unknown>;
};

const getLastResultProps = () => {
  const lastCall = resultPropsSpy.mock.calls.at(-1);
  expect(lastCall).toBeTruthy();
  return lastCall?.[0] as Record<string, unknown>;
};

const progressToResult = async () => {
  fireEvent.click(screen.getByTestId('battle-vs-ready'));

  await waitFor(() => {
    expect(screen.getByTestId('instructions-ready')).toBeInTheDocument();
  });
  fireEvent.click(screen.getByTestId('instructions-ready'));

  const practiceButton = screen.queryByTestId('practice-complete');
  if (practiceButton) {
    fireEvent.click(practiceButton);
  }

  fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
  await waitFor(() => {
    expect(screen.getByTestId('encounter-result-screen')).toBeInTheDocument();
  });
};

describe('AstralEncounterModal companion portrait resolution', () => {
  beforeEach(() => {
    battleVsPropsSpy.mockClear();
    resultPropsSpy.mockClear();
    useCompanionMock.mockReset();
    refetchCompanionMock.mockReset();
    localStorage.clear(); passMock.mockClear(); closeMock.mockClear();
    onCompleteMock.mockReset();
    onCompleteMock.mockResolvedValue({
      persisted: true,
      xpAwarded: 42,
      xpCapApplied: false,
    });
    battleStateHookValue.dealDamage.mockReset();
    battleStateHookValue.resetBattle.mockReset();
    battleStateHookValue.getResult.mockClear();
  });

  it('uses hatchling preset art on the reveal screen when stage 1 data still stores egg art', () => {
    renderModal();

    const expectedImageUrl = '/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__nature.png';
    const expectedFocal = getBundledCompanionImageFocalPoint(expectedImageUrl);
    const props = getLastBattleProps();

    expect(props.companionImageUrl).toBe(expectedImageUrl);
    expect(props.companionImageFocalX).toBe(expectedFocal?.x ?? null);
    expect(props.companionImageFocalY).toBe(expectedFocal?.y ?? null);
  });

  it('keeps hatchling preset art on the result screen when stage 1 data still stores egg art', async () => {
    renderModal();

    await progressToResult();

    const expectedImageUrl = '/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__nature.png';
    const expectedFocal = getBundledCompanionImageFocalPoint(expectedImageUrl);
    const props = getLastResultProps();

    expect(props.companionImageUrl).toBe(expectedImageUrl);
    expect(props.companionImageFocalX).toBe(expectedFocal?.x ?? null);
    expect(props.companionImageFocalY).toBe(expectedFocal?.y ?? null);
  });

  it('keeps stage 0 companions on shared egg art even when a preset-backed image URL is stale', () => {
    renderModal({
      current_stage: 0,
      current_image_url:
        'https://example.supabase.co/storage/v1/object/public/companion-presets/dragon/t0_egg/normal/dragon__t0_egg__normal__light.png',
      preset_id: 'dragon',
      core_element: 'light',
    });

    const props = getLastBattleProps();
    expect(props.companionImageUrl).toBe('/companion-eggs/v3/egg__t0_egg__normal__light.webp');
  });

  it('passes through already-correct stage 1 hatchling art', () => {
    renderModal({
      current_image_url: '/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__nature.png',
    });

    const props = getLastBattleProps();
    expect(props.companionImageUrl).toBe('/companion-presets/fox/t1_youth/normal/fox__t1_youth__normal__nature.png');
  });
  it('ends a multi-phase encounter after a fatal round, showing scores before the result', async () => {
    renderModal({}, { total_phases: 3 }, { phases: 3 });
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice = screen.queryByTestId('practice-complete');
    if (practice) fireEvent.click(practice);
    fireEvent.click(await screen.findByRole('button', { name: 'Lose final life' }));
    expect(onCompleteMock).not.toHaveBeenCalled();
    fireEvent.click(await screen.findByTestId('scores-continue'));
    await screen.findByTestId('encounter-result-screen');
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
    expect(onCompleteMock).toHaveBeenCalledWith(expect.objectContaining({ accuracy: 49, phasesCompleted: 1 }));
    expect(screen.queryByTestId('instructions-ready')).not.toBeInTheDocument();
  });

  it.each([[true, false], [true, true], [false, false], [false, true]])('uses the Resist answer %s even when game defeat is %s', async (resisted, lostGame) => {
    renderModal({}, {trigger_type:'urge_resist'});
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice=screen.queryByTestId('practice-complete'); if(practice) fireEvent.click(practice);
    expect(screen.queryByText(/Did you get through the urge/)).not.toBeInTheDocument();
    if (lostGame) fireEvent.click(await screen.findByRole('button', { name: 'Lose final life' }));
    else fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
    await screen.findByText(/Did you get through the urge/);
    expect(screen.queryByTestId('instructions-ready')).not.toBeInTheDocument();
    expect(onCompleteMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button',{name:resisted?'Yes, I resisted':'Not this time'}));
    await screen.findByTestId('encounter-result-screen');
    expect(onCompleteMock).toHaveBeenCalledWith(expect.objectContaining({resisted}));
    expect(getLastResultProps()).toMatchObject({result: resisted ? 'good' : 'fail', resisted, tiltBonus: false});
    expect(getLastResultProps().retryAvailableAt).toBeUndefined();
  });
  it.each([
    ['word_rush', 'extra-WordRush'], ['word_connect', 'extra-WordConnect'], ['number_merge', 'extra-NumberMerge'],
  ] as const)('starts a multi-phase encounter with its selected %s game', async (game, testId) => {
    renderModal({}, { total_phases: 3 }, { phases: 3, miniGameType: game });
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice = screen.queryByTestId('practice-complete');
    if (practice) fireEvent.click(practice);
    expect(await screen.findByTestId(testId)).toBeInTheDocument();
    expect(screen.getByTestId('battle-header')).toHaveAttribute('data-compact', 'true');
  });

  it('offers the seven active games after the first round and persists only the original result', async () => {
    renderModal({}, { trigger_type: 'urge_resist' });
    expect(screen.queryByRole('button', { name: /Keep playing/ })).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice = screen.queryByTestId('practice-complete'); if (practice) fireEvent.click(practice);
    fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
    fireEvent.click(await screen.findByRole('button', { name: /Keep playing/ }));
    const games = [
      ['Energy Beam', 'energy-beam-game'], ['Tap Sequence', 'extra-TapSequence'],
      ['Galactic Match', 'extra-GalacticMatch'],
      ['Astral Frequency', 'extra-AstralFrequency'],
      ['Word Rush', 'extra-WordRush'], ['Word Connect', 'extra-WordConnect'], ['Number Merge', 'extra-NumberMerge'],
    ];
    for (const [name, testId] of games) {
      expect(screen.getAllByRole('button', { name: /^Play / })).toHaveLength(7);
      fireEvent.click(screen.getByRole('button', { name: `Play ${name}` }));
      fireEvent.click(await screen.findByTestId('instructions-ready'));
      expect(screen.queryByTestId('practice-complete')).not.toBeInTheDocument();
      fireEvent.click(await screen.findByTestId(testId));
      fireEvent.click(await screen.findByTestId('scores-continue'));
      await screen.findByText('Choose your next game');
      expect(onCompleteMock).not.toHaveBeenCalled();
    }
    fireEvent.click(screen.getByRole('button', { name: 'Finish & check in' }));
    fireEvent.click(screen.getByRole('button', { name: 'Yes, I resisted' }));
    await screen.findByTestId('encounter-result-screen');
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
    expect(onCompleteMock).toHaveBeenCalledWith(expect.objectContaining({accuracy:75, phasesCompleted:1, resisted:true}));
    expect(passMock).not.toHaveBeenCalled();
  });

  it('lets a player replay after saving without saving or awarding the encounter again', async () => {
    renderModal(); await progressToResult();
    for (let round = 0; round < 2; round++) {
      if (round === 0) fireEvent.click(screen.getByRole('button', { name: /Keep playing/ }));
      fireEvent.click(screen.getByRole('button', { name: 'Play Energy Beam' }));
      fireEvent.click(await screen.findByTestId('instructions-ready'));
      fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
      await screen.findByText('Choose your next game');
    }
    fireEvent.click(screen.getByRole('button', { name: 'Return to my day' }));
    expect(closeMock).toHaveBeenCalledWith(false);
    expect(onCompleteMock).toHaveBeenCalledTimes(1);
    expect(passMock).not.toHaveBeenCalled();
  });

  it('leaves an optional game without passing or discarding the initial round', async () => {
    renderModal({}, {trigger_type:'urge_resist'});
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice=screen.queryByTestId('practice-complete'); if(practice) fireEvent.click(practice);
    fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
    fireEvent.click(await screen.findByRole('button', {name:/Keep playing/}));
    fireEvent.click(screen.getByRole('button', {name:'Play Galactic Match'}));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    await screen.findByTestId('extra-GalacticMatch');
    fireEvent.click(screen.getByRole('button', {name:'Exit encounter'}));
    fireEvent.click(screen.getByRole('button', {name:'Choose another game'}));
    await screen.findByText('Choose your next game');
    expect(passMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', {name:'Finish & check in'}));
    fireEvent.click(screen.getByRole('button', {name:'Not this time'}));
    await screen.findByTestId('encounter-result-screen');
    expect(onCompleteMock).toHaveBeenCalledWith(expect.objectContaining({accuracy:75,resisted:false}));
  });

  it('keeps failed results for retry and clears the device draft only after a receipt', async () => {
    onCompleteMock.mockResolvedValueOnce({persisted:false,xpAwarded:0,xpCapApplied:false});
    renderModal();
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice=screen.queryByTestId('practice-complete'); if(practice) fireEvent.click(practice);
    fireEvent.click(await screen.findByTestId('energy-beam-game'));
    fireEvent.click(await screen.findByTestId('scores-continue'));
    await screen.findByRole('button',{name:'Retry save'});
    expect(localStorage.getItem('cosmiq:encounter-results:user-1')).toContain(baseEncounter.id);
    expect(screen.getByRole('button',{name:'Close for now'})).toBeInTheDocument();
    const original=onCompleteMock.mock.calls[0][0];
    fireEvent.click(screen.getByRole('button',{name:'Retry save'}));
    await screen.findByTestId('encounter-result-screen');
    expect(onCompleteMock).toHaveBeenLastCalledWith(original);
    expect(localStorage.getItem('cosmiq:encounter-results:user-1')).toBeNull();
  });

});

vi.mock('./TapSequenceGame', () => ({ TapSequenceGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-TapSequence" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish TapSequence</button> }));

vi.mock('./OrbMatchGame', () => ({ OrbMatchGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-OrbMatch" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish OrbMatch</button> }));

vi.mock('./GalacticMatchGame', () => ({ GalacticMatchGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-GalacticMatch" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish GalacticMatch</button> }));

vi.mock('./AstralFrequencyGame', () => ({ AstralFrequencyGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-AstralFrequency" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish AstralFrequency</button> }));

vi.mock('./EclipseTimingGame', () => ({ EclipseTimingGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-EclipseTiming" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish EclipseTiming</button> }));

vi.mock('./StarfallDodgeGame', () => ({ StarfallDodgeGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-StarfallDodge" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish StarfallDodge</button> }));

vi.mock('./SoulSerpentGame', () => ({ SoulSerpentGame: ({ onComplete }: { onComplete: (result: unknown) => void }) => <button data-testid="extra-SoulSerpent" onClick={() => onComplete({success:false,accuracy:10,result:'fail'})}>Finish SoulSerpent</button> }));


describe('Shelved encounter recovery', () => {
  it.each([['eclipse_timing','extra-EclipseTiming'],['soul_serpent','extra-SoulSerpent'],['starfall_dodge','extra-StarfallDodge']] as const)('resumes saved %s with an available game and a compact opponent header', async (game,testId) => {
    localStorage.clear();
    renderModal({}, { mini_game_type: game }, { miniGameType: game });
    fireEvent.click(screen.getByTestId('battle-vs-ready'));
    fireEvent.click(await screen.findByTestId('instructions-ready'));
    const practice = screen.queryByTestId('practice-complete');
    if (practice) fireEvent.click(practice);
    await screen.findByTestId('extra-WordConnect');
    expect(screen.queryByTestId(testId)).not.toBeInTheDocument();
    expect(screen.getByTestId('encounter-fullscreen-shell')).toHaveStyle({ bottom: '0px' });
    expect(screen.getByTestId('battle-header')).toHaveAttribute('data-compact', 'true');
    expect(screen.queryByTestId('dialog-root')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Exit encounter' })).toBeInTheDocument();
  });
});

vi.mock('./WordGames', () => ({
 WordRushGame: ({onComplete}: {onComplete:(result:unknown)=>void}) => <button data-testid="extra-WordRush" onClick={()=>onComplete({success:true,accuracy:80,result:'good',gameStats:{score:400}})}>Finish Word Rush</button>,
 WordConnectGame: ({onComplete}: {onComplete:(result:unknown)=>void}) => <button data-testid="extra-WordConnect" onClick={()=>onComplete({success:true,accuracy:80,result:'good',gameStats:{score:400}})}>Finish Word Connect</button>,
}));
vi.mock('./NumberMergeGame', () => ({ NumberMergeGame: ({onComplete}: {onComplete:(result:unknown)=>void}) => <button data-testid="extra-NumberMerge" onClick={()=>onComplete({success:true,accuracy:80,result:'good',gameStats:{score:400}})}>Finish Number Merge</button> }));
