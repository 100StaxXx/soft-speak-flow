import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/hooks/useCompanionMemories", () => ({
  useCompanionMemories: () => ({
    currentBond: null,
    isLoading: false,
  }),
}));

import { HABIT_XP_REWARDS, QUEST_XP_REWARDS, SYSTEM_XP_REWARDS, MAIN_QUEST_XP_MULTIPLIER } from "@/config/xpRewards";
import { NextEvolutionPreview } from "./NextEvolutionPreview";

describe("NextEvolutionPreview", () => {
  it("keeps level progress but removes ready-form reminders when evolution is deferred", () => {
    render(<NextEvolutionPreview currentStage={1} currentXP={100} nextEvolutionXP={240} progressPercent={100} evolutionDeferred showBondProgress={false} />);
    expect(screen.getByText("Next Level")).toBeInTheDocument();
    expect(screen.queryByText(/New form ready|Next form:/)).not.toBeInTheDocument();
    expect(screen.getByTestId("next-evolution-progress")).not.toHaveClass("motion-safe:animate-pulse");
  });
  it("draws truthful base XP tips from reward configuration instead of stale ranges", () => {
    render(<NextEvolutionPreview currentStage={1} currentXP={39} nextEvolutionXP={60} progressPercent={30} showBondProgress={false} />);
    expect(screen.getByText(`${HABIT_XP_REWARDS.EASY}–${HABIT_XP_REWARDS.HARD} base XP`)).toBeInTheDocument();
    expect(screen.getByText(`+${SYSTEM_XP_REWARDS.ALL_HABITS_COMPLETE} base XP bonus`)).toBeInTheDocument();
    expect(screen.getByText(`${QUEST_XP_REWARDS.EASY}–${QUEST_XP_REWARDS.HARD} base XP`)).toBeInTheDocument();
    expect(screen.getByText(`Main Quests earn ${MAIN_QUEST_XP_MULTIPLIER}× base XP. Streak boosts and daily limits can change the final award.`)).toBeInTheDocument();
    expect(screen.queryByText("7-24 XP")).not.toBeInTheDocument();
    expect(screen.queryByText("8-28 XP (Main Quest 1.5x)")).not.toBeInTheDocument();
  });
  it("applies near-evolution pulse accent at 97% when not ready", () => {
    render(
      <NextEvolutionPreview
        currentStage={4}
        currentXP={97}
        nextEvolutionXP={100}
        progressPercent={97}
        showBondProgress={false}
      />,
    );

    expect(screen.getByTestId("next-evolution-progress")).toHaveClass("motion-safe:animate-pulse");
  });

  it("does not apply pulse accent below near-evolution threshold", () => {
    render(
      <NextEvolutionPreview
        currentStage={4}
        currentXP={96}
        nextEvolutionXP={100}
        progressPercent={96}
        showBondProgress={false}
      />,
    );

    expect(screen.getByTestId("next-evolution-progress")).not.toHaveClass("motion-safe:animate-pulse");
  });

  it("keeps ready state copy and suppresses near-only pulse when evolvable", () => {
    render(
      <NextEvolutionPreview
        currentStage={4}
        currentXP={100}
        nextEvolutionXP={100}
        progressPercent={100}
        showBondProgress={false}
      />,
    );

    expect(screen.getByText("New form ready: Form 2 • Initiate")).toBeInTheDocument();
    expect(screen.getByText("Form 2 • Initiate")).toBeInTheDocument();
    expect(screen.getByText("Next Form")).toBeInTheDocument();
    expect(screen.getByTestId("next-evolution-progress")).not.toHaveClass("motion-safe:animate-pulse");
  });

  it("shows intermediate level progress without evolution readiness", () => {
    render(
      <NextEvolutionPreview
        currentStage={1}
        currentXP={39}
        nextEvolutionXP={60}
        progressPercent={30}
        showBondProgress={false}
      />,
    );

    expect(screen.getByText("21 XP needed")).toBeInTheDocument();
    expect(screen.getByText("Level 3 • Hatchling")).toBeInTheDocument();
    expect(screen.getByText("Next form: Form 2 • Initiate at Level 5")).toBeInTheDocument();
  });
});
