import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AstralEncounterProvider } from './AstralEncounterProvider';

const mocks = vi.hoisted(() => ({
  passEncounter: vi.fn(), closeEncounter: vi.fn(), setShowEncounterModal: vi.fn(),
  completeEncounterAsync: vi.fn(), toastError: vi.fn(),
}));
vi.mock('@/contexts/AstralEncounterContext', () => ({
  AstralEncounterContextProvider: ({ children }: React.PropsWithChildren) => <>{children}</>,
  useAstralEncounterContext: () => ({
    activeEncounter: null, showEncounterModal: true, ...mocks,
  }),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('@/utils/platformTargets', () => ({ isMacSession: () => false }));
vi.mock('@/components/ui/sonner', () => ({ toast: { error: mocks.toastError } }));
vi.mock('./AstralEncounterModal', () => ({
  AstralEncounterModal: ({ onPass }: { onPass: () => Promise<void> }) => <button onClick={onPass}>Pass encounter</button>,
}));

beforeEach(() => { vi.clearAllMocks(); mocks.passEncounter.mockResolvedValue(true); });
describe('passing encounters', () => {
  it('dismisses repeated encounters without suggesting that the player disable them', async () => {
    render(<AstralEncounterProvider><p>Companion</p></AstralEncounterProvider>);
    const pass = await screen.findByRole('button', { name: 'Pass encounter' });
    for (let i = 0; i < 6; i++) await act(async () => { fireEvent.click(pass); });
    expect(mocks.passEncounter).toHaveBeenCalledTimes(6);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/disable encounters|taking a break from encounters/i)).not.toBeInTheDocument();
  });
  it('still lets the player leave when saving a pass fails', async () => {
    mocks.passEncounter.mockResolvedValue(false);
    render(<AstralEncounterProvider><p>Companion</p></AstralEncounterProvider>);
    fireEvent.click(await screen.findByRole('button', { name: 'Pass encounter' }));
    await waitFor(() => expect(mocks.closeEncounter).toHaveBeenCalledTimes(1));
    expect(mocks.toastError).toHaveBeenCalledOnce();
  });
});
