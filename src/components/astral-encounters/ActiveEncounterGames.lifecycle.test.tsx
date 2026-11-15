import React, { useEffect } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { OrbMatchGame } from './OrbMatchGame';
import { GalacticMatchGame, getGalacticLevelConfig } from './GalacticMatchGame';
import { TapSequenceGame } from './TapSequenceGame';
import { SoulSerpentGame } from './SoulSerpentGame';
import { EnergyBeamGame } from './EnergyBeamGame';
import { useSingleCompletion } from './gameLifecycle';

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

vi.mock('@/utils/soundEffects', () => ({
  playHabitComplete: vi.fn(),
  playMissionComplete: vi.fn(),
  playXPGain: vi.fn(),
}));

const baseProps = {
  companionStats: { mind: 50, body: 50, soul: 50 },
  difficulty: 'master' as const,
};

const advance = (ms: number) => {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
};

const getGalacticCards = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('div.relative.w-full.h-full')) as HTMLDivElement[];

const getPlayableGalacticButtons = (container: HTMLElement) =>
  getGalacticCards(container).filter((card) => !card.hasAttribute('disabled'));

const completeGalacticLevel = (container: HTMLElement) => {
  const getInteractiveCards = () => getGalacticCards(container).filter((card) => !card.hasAttribute('disabled'));

  // With fake timers, phase transitions need incremental advancement to re-render and reschedule.
  for (let i = 0; i < 30 && getInteractiveCards().length < 4; i++) {
    advance(500);
  }

  const firstMoveCards = getInteractiveCards();
  expect(firstMoveCards.length).toBeGreaterThanOrEqual(4);

  // Deterministic pairing for level-1 shuffle when Math.random() is stubbed to 0.
  fireEvent.click(firstMoveCards[0]);
  fireEvent.click(firstMoveCards[2]);
  advance(500);

  fireEvent.click(firstMoveCards[1]);
  fireEvent.click(firstMoveCards[3]);
  advance(500);
};

describe('active encounter lifecycle hardening', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('Energy Beam starts with real enemies and awards no phantom wave', () => {
    const damage=vi.fn();
    render(<EnergyBeamGame {...baseProps} difficulty="easy" compact onComplete={vi.fn()} onDamage={damage}/>);
    advance(3000);
    expect(screen.getByText('WAVE 1')).toBeInTheDocument();
    expect(damage).not.toHaveBeenCalled();
    expect(screen.queryByText('Enemies incoming!')).not.toBeInTheDocument();
  });

  it('useSingleCompletion emits only once', () => {
    const onComplete = vi.fn();

    const Harness = () => {
      const { completeOnce } = useSingleCompletion(onComplete);

      useEffect(() => {
        completeOnce('first');
        completeOnce('second');
      }, [completeOnce]);

      return null;
    };

    render(<Harness />);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith('first');
  });

  it('OrbMatch never emits duplicate completion during extended timer advancement', () => {
    const onComplete = vi.fn();
    render(
      <OrbMatchGame
        {...baseProps}
        difficulty="easy"
        onComplete={onComplete}
        isPractice
        maxTimer={1}
      />,
    );

    advance(25000);
    expect(onComplete.mock.calls.length).toBeLessThanOrEqual(1);

    advance(10000);
    expect(onComplete.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('TapSequence never emits duplicate completion during extended interaction', () => {
    const onComplete = vi.fn();
    const { container } = render(
      <TapSequenceGame
        {...baseProps}
        onComplete={onComplete}
      />,
    );

    // Countdown + show sequence
    advance(11000);

    for (let i = 0; i < 6 && onComplete.mock.calls.length === 0; i++) {
      const orbButtons = Array.from(container.querySelectorAll('.touch-target'))
        .filter((btn) => !(btn as HTMLButtonElement).disabled) as HTMLButtonElement[];
      orbButtons.forEach((button) => {
        fireEvent.click(button);
      });
      advance(2500);
    }

    advance(10000);
    expect(onComplete.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('GalacticMatch never emits duplicate completion during extended interaction', () => {
    const onComplete = vi.fn();
    const { container } = render(
      <GalacticMatchGame
        {...baseProps}
        onComplete={onComplete}
      />,
    );

    // Countdown + reveal + hide
    advance(9000);

    for (let i = 0; i < 8 && onComplete.mock.calls.length === 0; i++) {
      const cardButtons = Array.from(container.querySelectorAll('button[style*="perspective"]'))
        .filter((btn) => !(btn as HTMLButtonElement).disabled) as HTMLButtonElement[];
      if (cardButtons.length < 2) {
        advance(1200);
        continue;
      }

      fireEvent.click(cardButtons[0]);
      fireEvent.click(cardButtons[1]);
      advance(2200);
    }

    advance(10000);
    expect(onComplete.mock.calls.length).toBeLessThanOrEqual(1);
  });

  it('Energy Beam ends after its last life is lost to diving enemies', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const done = vi.fn();
    const damage = vi.fn();
    render(<EnergyBeamGame {...baseProps} compact onComplete={done} onDamage={damage} maxTimer={180} />);
    for (let i = 0; i < 1800 && done.mock.calls.length === 0; i++) advance(100);
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({ endReason: 'defeat', result: 'fail' });
    const hits = damage.mock.calls.filter(([event]) => event.target === 'player').length;
    expect(hits).toBe(2);
    advance(10000);
    expect(done).toHaveBeenCalledTimes(1);
    expect(damage.mock.calls.filter(([event]) => event.target === 'player')).toHaveLength(hits);
  });

  it('Snake ends on self-collision, preserves collected stardust, and never revives', () => {
    const random = vi.spyOn(Math, 'random').mockReturnValue(0);
    const done = vi.fn();
    const damage = vi.fn();
    render(<SoulSerpentGame {...baseProps} difficulty="easy" onComplete={done} onDamage={damage} />);
    const nextFood = (body: number[][], target: number[]) => {
      const free: number[][] = [];
      for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) {
        if (!body.some(([bx, by]) => bx === x && by === y)) free.push([x, y]);
      }
      random.mockReturnValue((free.findIndex(([x, y]) => x === target[0] && y === target[1]) + 0.1) / free.length);
    };
    advance(3000);
    advance(336); // First RAF aligns to the next frame, then move to 6,5.
    nextFood([[7,5],[6,5]], [8,5]);
    advance(320); // First stardust
    nextFood([[8,5],[7,5],[6,5]], [9,5]);
    advance(320);
    nextFood([[9,5],[8,5],[7,5],[6,5]], [9,6]);
    advance(320);
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    nextFood([[9,6],[9,5],[8,5],[7,5],[6,5]], [0,0]);
    advance(320);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    advance(320);
    expect(done).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: 'ArrowUp' });
    advance(320); // Hit the body at 8,5.
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({ endReason: 'defeat', result: 'fail', highScoreValue: 4 });
    expect(damage).toHaveBeenCalledWith(expect.objectContaining({ target: 'player', source: 'collision' }));
    advance(60000);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('Galactic Match ends on its last life and cannot revive from delayed reveal callbacks', () => {
    vi.spyOn(Math,'random').mockReturnValue(0);
    const done=vi.fn(), damage=vi.fn();
    const {container}=render(<GalacticMatchGame {...baseProps} difficulty="easy" compact onComplete={done} onDamage={damage}/>);
    for(let life=4;life>0;life--){
      for(let i=0;i<35&&getPlayableGalacticButtons(container).length<4;i++)advance(500);
      const cards=getPlayableGalacticButtons(container);expect(cards).toHaveLength(4);
      const first=cards[0];const second=cards.find(c=>c.querySelector('.cosmiq-memory-face')!.textContent!==first.querySelector('.cosmiq-memory-face')!.textContent)!;
      fireEvent.click(first);fireEvent.click(second);
      if(life>1){expect(done).not.toHaveBeenCalled();advance(5000);}
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({success:false,result:'fail',endReason:'defeat',highScoreValue:0});
    const hits=damage.mock.calls.length;advance(180000);
    expect(done).toHaveBeenCalledTimes(1);expect(damage).toHaveBeenCalledTimes(hits);
    expect(screen.queryByText(/Second wind/i)).not.toBeInTheDocument();
  });

  it('Tap Sequence ends on its last life and ignores repeated taps during reset', () => {
    vi.spyOn(Math,'random').mockReturnValue(0);
    const done=vi.fn(),damage=vi.fn();
    const {container}=render(<TapSequenceGame {...baseProps} difficulty="easy" compact onComplete={done} onDamage={damage}/>);
    for(let life=4;life>0;life--){
      let orbs:HTMLElement[]=[];
      for(let i=0;i<40;i++){
        orbs=Array.from(container.querySelectorAll<HTMLElement>('.touch-target')).filter(b=>!b.hasAttribute('disabled'));
        if(orbs.length)break;advance(500);
      }
      expect(orbs.length).toBeGreaterThan(1);
      const wrong=orbs[0]; // Seeded shuffle puts order 2 first, even while numbers are hidden.
      fireEvent.click(wrong);fireEvent.click(wrong);fireEvent.click(wrong);
      expect(damage).toHaveBeenCalledTimes(5-life);
      if(life>1){expect(done).not.toHaveBeenCalled();advance(5000);}
    }
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({success:false,result:'fail',endReason:'defeat'});
    advance(180000);expect(done).toHaveBeenCalledTimes(1);expect(damage).toHaveBeenCalledTimes(4);
  });

  it('GalacticMatch auto-advances after level complete overlay without freezing', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const onComplete = vi.fn();
    const { container } = render(
      <GalacticMatchGame
        {...baseProps}
        difficulty="easy"
        compact
        onComplete={onComplete}
      />,
    );

    completeGalacticLevel(container);
    expect(screen.getByText('Level 1 Complete!')).toBeInTheDocument();

    // The recap shows the actual earned bonus and gives time to read it.
    expect(screen.getByText('Flawless memory')).toBeInTheDocument();
    expect(screen.getByText('+15')).toBeInTheDocument();
    expect(screen.getByText('Total score')).toBeInTheDocument();
    advance(1500);
    expect(screen.getByText('Level 1 Complete!')).toBeInTheDocument();
    advance(1600);

    expect(screen.queryByText('Level 1 Complete!')).not.toBeInTheDocument();
    expect(screen.getByText('Board 2')).toBeInTheDocument();
    for (let i = 0; i < 20 && getPlayableGalacticButtons(container).length === 0; i++) {
      advance(500);
    }
    const levelTwoButtons = getPlayableGalacticButtons(container);
    expect(levelTwoButtons.length).toBeGreaterThan(0);
    const enabledBeforeTap = levelTwoButtons.length;
    fireEvent.click(levelTwoButtons[0]);
    expect(getPlayableGalacticButtons(container).length).toBeLessThan(enabledBeforeTap);
    expect(onComplete).toHaveBeenCalledTimes(0);
    // Memory play remains available even after the old deadline has passed.
    advance(180000);
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Round time remaining')).not.toBeInTheDocument();
  });

  it('GalacticMatch Continue button advances immediately from level complete overlay', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const onComplete = vi.fn();
    const { container } = render(
      <GalacticMatchGame
        {...baseProps}
        difficulty="easy"
        compact
        onComplete={onComplete}
      />,
    );

    completeGalacticLevel(container);
    const continueButton = screen.getByRole('button', { name: 'Continue' });
    fireEvent.click(continueButton);

    expect(screen.queryByText('Level 1 Complete!')).not.toBeInTheDocument();
    expect(screen.getByText('Board 2')).toBeInTheDocument();

    // Ensure pending auto timer cannot cause an extra advance.
    advance(3500);
    expect(screen.getByText('Board 2')).toBeInTheDocument();
    expect(onComplete).toHaveBeenCalledTimes(0);
  });

  it('continues Galactic Match beyond three boards and saves only when the player finishes', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const done = vi.fn();
    const { container } = render(<GalacticMatchGame {...baseProps} difficulty="easy" compact onComplete={done} />);
    for (let board = 1; board <= 5; board++) {
      for (let i = 0; i < 35 && getPlayableGalacticButtons(container).length === 0; i++) advance(500);
      const cards = getPlayableGalacticButtons(container);
      expect(cards.length).toBeGreaterThan(0);
      advance(180000);
      expect(done).not.toHaveBeenCalled();
      const pairs = new Map<string, HTMLElement[]>();
      cards.forEach(card => {
        const symbol = card.querySelector('.cosmiq-memory-face')!.textContent!;
        pairs.set(symbol, [...(pairs.get(symbol) ?? []), card]);
      });
      for (const pair of pairs.values()) {
        expect(pair).toHaveLength(2);
        fireEvent.click(pair[0]); fireEvent.click(pair[1]); advance(500);
      }
      expect(done).not.toHaveBeenCalled();
      if (board < 5) advance(3100);
    }
    fireEvent.click(screen.getByRole('button', {name:'Finish run & see scores'}));
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({accuracy:100,result:'perfect',gameStats:{level:5}});
    advance(180000); expect(done).toHaveBeenCalledTimes(1);
  });

  it('accepts rapid correct pairs, small finger movement, and ignores scrolling or duplicate clicks', () => {
    class TestPointerEvent extends MouseEvent {
      pointerId: number; isPrimary: boolean;
      constructor(type: string, options: PointerEventInit = {}) { super(type, options); this.pointerId=options.pointerId??1; this.isPrimary=options.isPrimary??true; }
    }
    vi.stubGlobal('PointerEvent',TestPointerEvent);
    try {
      vi.spyOn(Math,'random').mockReturnValue(0);
      const {container}=render(<GalacticMatchGame {...baseProps} difficulty="easy" compact onComplete={vi.fn()}/>);
      for(let i=0;i<35&&getPlayableGalacticButtons(container).length===0;i++)advance(500);
      const cards=getPlayableGalacticButtons(container);expect(cards).toHaveLength(4);
      const tap=(card:HTMLElement,dx=0)=>{
        fireEvent.pointerDown(card,{button:0,pointerId:1,clientX:100,clientY:100});
        fireEvent.pointerUp(card,{button:0,pointerId:1,clientX:100+dx,clientY:100});
        fireEvent.click(card,{detail:1});
      };
      tap(cards[0],50);expect(cards[0]).toHaveAttribute('aria-label','Reveal card 1');
      fireEvent.pointerDown(cards[0],{button:0,pointerId:1,clientX:100,clientY:100});fireEvent.pointerCancel(cards[0]);fireEvent.click(cards[0],{detail:1});
      expect(cards[0]).toHaveAttribute('aria-label','Reveal card 1');
      tap(cards[0],10);tap(cards[2],8);tap(cards[1],6);tap(cards[3],0);
      expect(cards.every(card=>card.getAttribute('aria-label')?.includes('matched'))).toBe(true);
      advance(500);expect(screen.getByText("Level 1 Complete!")).toBeInTheDocument();
    } finally {vi.unstubAllGlobals();}
  });

  it('keeps Tap Sequence going past four patterns until the player finishes', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const done = vi.fn();
    const { container } = render(<TapSequenceGame {...baseProps} difficulty="easy" compact onComplete={done} />);
    for (let pattern = 1; pattern <= 6; pattern++) {
      const playable = () => Array.from(container.querySelectorAll<HTMLElement>('[aria-label^="Orb "]')).filter(orb => !orb.hasAttribute('disabled'));
      for (let i = 0; i < 40 && playable().length === 0; i++) advance(500);
      const orbs = playable(); expect(orbs.length).toBeGreaterThanOrEqual(3);
      advance(180000); expect(done).not.toHaveBeenCalled();
      // Fisher-Yates at zero rotates order: the last orb is first in each new pattern.
      for (const orb of [orbs[orbs.length - 1], ...orbs.slice(0, -1)]) fireEvent.click(orb);
      advance(1100);
      expect(done).not.toHaveBeenCalled();
    }
    fireEvent.click(screen.getByRole('button',{name:'Finish run & see scores'}));
    expect(done).toHaveBeenCalledTimes(1);
    expect(done.mock.calls[0][0]).toMatchObject({accuracy:100,result:'perfect'});
    advance(180000); expect(done).toHaveBeenCalledTimes(1);
  });

  it('cleans up timers safely on unmount for all active games', () => {
    const orbComplete = vi.fn();
    const tapComplete = vi.fn();
    const galacticComplete = vi.fn();
    const energyComplete = vi.fn();

    const orb = render(
      <OrbMatchGame {...baseProps} difficulty="easy" onComplete={orbComplete} isPractice maxTimer={1} />,
    );
    const tap = render(
      <TapSequenceGame {...baseProps} onComplete={tapComplete} />,
    );
    const galactic = render(
      <GalacticMatchGame {...baseProps} onComplete={galacticComplete} />,
    );
    const energy = render(
      <EnergyBeamGame {...baseProps} onComplete={energyComplete} isPractice />,
    );

    advance(2500);
    orb.unmount();
    tap.unmount();
    galactic.unmount();
    energy.unmount();

    advance(15000);

    expect(orbComplete).toHaveBeenCalledTimes(0);
    expect(tapComplete).toHaveBeenCalledTimes(0);
    expect(galacticComplete).toHaveBeenCalledTimes(0);
    expect(energyComplete).toHaveBeenCalledTimes(0);
  });

  it('EnergyBeam keyboard listeners are not reattached during play and are removed on unmount', () => {
    const onComplete = vi.fn();
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');

    const view = render(
      <EnergyBeamGame
        {...baseProps}
        difficulty="easy"
        onComplete={onComplete}
      />,
    );

    advance(4000); // countdown -> playing and listener registration

    const keydownAdds = addSpy.mock.calls.filter(([eventName]) => eventName === 'keydown').length;
    const keyupAdds = addSpy.mock.calls.filter(([eventName]) => eventName === 'keyup').length;

    advance(300); // short in-play window to avoid expected phase transitions

    const keydownAddsAfter = addSpy.mock.calls.filter(([eventName]) => eventName === 'keydown').length;
    const keyupAddsAfter = addSpy.mock.calls.filter(([eventName]) => eventName === 'keyup').length;

    expect(keydownAddsAfter).toBe(keydownAdds);
    expect(keyupAddsAfter).toBe(keyupAdds);

    view.unmount();

    const keydownRemoves = removeSpy.mock.calls.filter(([eventName]) => eventName === 'keydown').length;
    const keyupRemoves = removeSpy.mock.calls.filter(([eventName]) => eventName === 'keyup').length;

    expect(keydownRemoves).toBeGreaterThan(0);
    expect(keyupRemoves).toBeGreaterThan(0);
  });
});


describe('Galactic Match progression', () => {
  it('adds pairs gradually, keeps safe board sizes, and shortens reveals by one second', () => {
    expect([1,2,3,4,5,6].map(level=>getGalacticLevelConfig(level,1,2,1.5).pairs)).toEqual([2,3,3,4,4,5]);
    expect(getGalacticLevelConfig(1,1,2,1.5).revealTime).toBe(4);
    expect(getGalacticLevelConfig(100,1,2,1.5).pairs).toBe(15);
    expect(getGalacticLevelConfig(1,1,4,0.75).revealTime).toBe(2);
  });
});
