import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';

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
vi.mock('./orbMatchLogic', async importOriginal => {
  const actual = await importOriginal<typeof import('./orbMatchLogic')>();
  return { ...actual, generateInitialColorGrid: ({ rows, cols }: { rows: number; cols: number }) => {
    const colors = ['water', 'earth', 'fire', 'light'];
    const grid = Array.from({ length: rows }, (_, row) => Array.from({ length: cols }, (_, col) => colors[(row + col) % 4]));
    grid[0][0] = 'water'; grid[0][1] = 'earth'; grid[0][2] = 'water'; grid[1][1] = 'water';
    return grid;
  } };
});
import { OrbMatchGame } from './OrbMatchGame';

describe('OrbMatchGame smoke', () => {
  it('renders the Starburst HUD without crashing', () => {
    render(
      <OrbMatchGame
        companionStats={{ mind: 50, body: 50, soul: 50 }}
        onComplete={vi.fn()}
        difficulty="easy"
        isPractice
      />,
    );

    expect(screen.getByText('Starburst - Level 1')).toBeInTheDocument();
    expect(screen.getByText(/Target:/)).toBeInTheDocument();
  });

  it('renders compact encounter layout with dynamic board sizing', () => {
    const { container } = render(
      <OrbMatchGame
        companionStats={{ mind: 50, body: 50, soul: 50 }}
        onComplete={vi.fn()}
        difficulty="easy"
        isPractice
        compact
      />,
    );

    expect(container.querySelector('.game-container')).toBeInTheDocument();
  });
});

it('resolves a swap when move and release arrive before the next render', async () => {
  vi.useFakeTimers();
  const complete = vi.fn();
  try {
    const { container } = render(<OrbMatchGame companionStats={{ mind: 50, body: 50, soul: 50 }} onComplete={complete} difficulty="easy" isPractice maxTimer={30} />);
    for (let i = 0; i < 10; i++) await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    const board = container.querySelector('.game-container') as HTMLElement;
    vi.spyOn(board, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 600, height: 500 } as DOMRect);
    fireEvent.mouseDown(board, { clientX: 150, clientY: 50 });
    act(() => {
      fireEvent.mouseMove(board, { clientX: 150, clientY: 150 });
      fireEvent.mouseUp(board);
    });
    for (let i = 0; i < 65; i++) await act(async () => { await vi.advanceTimersByTimeAsync(500); });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete.mock.calls[0][0].gameStats.score).toBeGreaterThan(0);
    expect(complete.mock.calls[0][0].accuracy).toBeGreaterThan(0);
  } finally { cleanup(); vi.useRealTimers(); }
});
