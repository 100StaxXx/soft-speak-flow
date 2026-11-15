import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FocusTab } from './FocusTab';
vi.mock('@/features/tasks/components/FocusTimer', () => ({ FocusTimer: () => <div>Pomodoro timer</div> }));
vi.mock('./ResistModePanel', () => ({ ResistModePanel: () => <div>Choose a habit to resist</div> }));
describe.each(['mobile', 'desktop'] as const)('FocusTab shortcuts on %s', layoutMode => {
  it('opens Resist directly and handles repeated shortcuts after a manual switch', () => {
    const view = render(<FocusTab layoutMode={layoutMode} focusRequestKey="resist-1" requestedMode="resist" />);
    expect(screen.getByText('Choose a habit to resist')).toBeInTheDocument();
    expect(screen.queryByText('Pomodoro timer')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }));
    expect(screen.getByText('Pomodoro timer')).toBeInTheDocument();
    view.rerender(<FocusTab layoutMode={layoutMode} focusRequestKey="resist-2" requestedMode="resist" />);
    expect(screen.getByText('Choose a habit to resist')).toBeInTheDocument();
    view.rerender(<FocusTab layoutMode={layoutMode} focusRequestKey="focus-1" requestedMode="focus" />);
    expect(screen.getByText('Pomodoro timer')).toBeInTheDocument();
  });
});
