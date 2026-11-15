import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { EncounterResultScreen } from './EncounterResult';
import type { Adversary } from '@/types/astralEncounters';

const adversary = { name: 'Test Wisp', statType: 'mind', statBoost: 1 } as Adversary;
describe('Resist check-in result', () => {
  it('celebrates a confirmed Resist after a zero-accuracy game without showing defeat or accuracy', () => {
    const onClose = vi.fn();
    render(<EncounterResultScreen adversary={adversary} result="fail" accuracy={0} resisted xpEarned={35} onClose={onClose} />);
    expect(screen.getByRole('heading', { name: 'Urge resisted' })).toBeInTheDocument();
    expect(screen.getByText('+35 XP')).toBeInTheDocument();
    expect(screen.queryByText(/Overcome by Shadow|Accuracy|Essence Slipped Away/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    expect(onClose).toHaveBeenCalledOnce();
  });
  it('records an honest not-this-time response without claiming victory after a perfect game', () => {
    render(<EncounterResultScreen adversary={adversary} result="perfect" accuracy={100} resisted={false} xpEarned={0} onClose={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Check-in saved' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('does not add to your resisted count');
    expect(screen.queryByText(/Victory|Accuracy|Essence Absorbed|Overcome by Shadow/)).not.toBeInTheDocument();
    expect(screen.getByText('Your game scores stay on the leaderboards.')).toBeInTheDocument();
  });
  it('still acknowledges a successful Resist when the daily XP limit is reached', () => {
    render(<EncounterResultScreen adversary={adversary} result="good" accuracy={20} resisted xpEarned={0} xpCapApplied onClose={() => {}} />);
    expect(screen.getByRole('heading', { name: 'Urge resisted' })).toBeInTheDocument();
    expect(screen.getByText(/Your successful Resist still counts/)).toBeInTheDocument();
    expect(screen.queryByText('+0 XP')).not.toBeInTheDocument();
  });
});
