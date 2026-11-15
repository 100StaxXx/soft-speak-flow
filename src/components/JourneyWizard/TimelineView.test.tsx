import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { getCompanionFrostedThemeStyle } from '@/lib/companionFrostedTheme';
import { TimelineView } from './TimelineView';

const feasibilityAssessment = {
  daysAvailable: 60,
  typicalDays: 90,
  feasibility: 'achievable' as const,
  message: 'This timeline can work well with steady effort.',
};

const phases = [
  {
    id: 'phase-1',
    name: 'Launch and First Steps',
    description: 'Set up the basics and start taking real action right away.',
    startDate: '2026-02-27',
    endDate: '2026-03-15',
    phaseOrder: 1,
  },
];

const milestones = [
  {
    id: 'milestone-1',
    title: 'First real progress',
    description: 'Keep the work active and moving forward.',
    targetDate: '2026-03-05',
    phaseOrder: 1,
    phaseName: 'Launch and First Steps',
    isPostcardMilestone: true,
    milestonePercent: 15,
  },
];

const rituals = [
  {
    id: 'ritual-1',
    title: 'Daily action block',
    description: 'Take one real action each day.',
    frequency: 'daily' as const,
    difficulty: 'medium' as const,
    estimatedMinutes: 30,
  },
];

describe('JourneyWizard TimelineView', () => {
  it('shows plain-English overlap guidance without exposing internal labels', () => {
    render(
      <TimelineView
        feasibilityAssessment={feasibilityAssessment}
        phases={phases}
        milestones={milestones}
        rituals={rituals}
        weeklyHoursEstimate={8}
        deadline="2026-04-28"
        executionModel="overlap_early"
        postcardCount={1}
        maxPostcards={7}
      />,
    );

    expect(
      screen.getByText('This plan starts the real work early and keeps momentum going throughout.'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/overlap_early/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/parallelizable/i)).not.toBeInTheDocument();
    expect(screen.getByText('Target date')).toBeInTheDocument();
    expect(screen.queryByText('Goal Complete!')).not.toBeInTheDocument();
  });

  it('applies supplied companion frosted variables to standalone timeline chrome', () => {
    const companionFrostedThemeStyle = getCompanionFrostedThemeStyle('#58d68d');
    const { container } = render(
      <TimelineView
        feasibilityAssessment={feasibilityAssessment}
        phases={phases}
        milestones={milestones}
        rituals={rituals}
        weeklyHoursEstimate={8}
        deadline="2026-04-28"
        companionFrostedThemeStyle={companionFrostedThemeStyle}
      />,
    );

    const root = container.firstElementChild as HTMLElement;
    expect(root).toHaveClass('companion-frosted-planner-light');
    expect(root.style.getPropertyValue('--companion-frosted-primary')).toBe(
      companionFrostedThemeStyle['--companion-frosted-primary'],
    );
    expect(container.innerHTML).toContain('rgba(var(--primary-rgb),0.44)');
    expect(container.innerHTML).not.toContain('rgba(28,87,135');
  });
});

it.each([[85 / 60, '1.4'], [2, '2'], [0.25, '0.3']])('formats %s weekly hours without long decimals', (hours, label) => {
  render(<TimelineView feasibilityAssessment={feasibilityAssessment} phases={phases} milestones={milestones} rituals={rituals} weeklyHoursEstimate={hours} deadline="2026-04-28" />);
  expect(screen.getByText(`~${label} hrs/week`)).toBeInTheDocument();
});
