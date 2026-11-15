import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { MentorResult } from "./MentorResult";

vi.mock("@/components/MentorAvatar", () => ({
  MentorAvatar: ({ mentorName }: { mentorName: string }) => (
    <div data-testid={`mentor-avatar-${mentorName.toLowerCase()}`} />
  ),
}));

const baseProps = {
  mentor: {
    id: "mentor-1",
    slug: "atlas",
    name: "Atlas",
    short_title: "The Strategist",
    primary_color: "#7B68EE",
  },
  explanation: {
    title: "Your Guide is Atlas",
    subtitle: "The Strategist",
    paragraph: "A focused guide for disciplined builders.",
    bullets: ["Build clear systems.", "Stay grounded under pressure."],
  },
  onConfirm: vi.fn(),
  onSeeAll: vi.fn(),
};

describe("MentorResult", () => {
  it("keeps the default mentor result presentation outside onboarding", () => {
    render(<MentorResult {...baseProps} />);

    expect(screen.getByTestId("mentor-result-root")).toHaveAttribute("data-appearance", "default");
    expect(screen.getByText("We've Found Your Guide")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /choose atlas as my guide/i })).toBeInTheDocument();
  }, 10000);

  it("renders the onboarding appearance when requested", () => {
    render(<MentorResult {...baseProps} appearance="onboarding" />);

    expect(screen.getByTestId("mentor-result-root")).toHaveAttribute("data-appearance", "onboarding");
    expect(screen.queryByText("We've Found Your Guide")).not.toBeInTheDocument();
    expect(screen.queryByText(/guide found|guide preview/i)).not.toBeInTheDocument();
    expect(screen.getByTestId("guide-introduction")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /choose atlas/i })).toBeInTheDocument();
  });
});

it('preserves choosing and browsing actions on the shared introduction', () => {
  const onConfirm = vi.fn(), onSeeAll = vi.fn();
  const { rerender } = render(<MentorResult {...baseProps} appearance="onboarding" onConfirm={onConfirm} onSeeAll={onSeeAll} />);
  screen.getByRole('button', { name: 'Choose Atlas' }).click();
  screen.getByRole('button', { name: 'See All Guides' }).click();
  expect(onConfirm).toHaveBeenCalledOnce(); expect(onSeeAll).toHaveBeenCalledOnce();
  rerender(<MentorResult {...baseProps} appearance="onboarding" isConfirming />);
  expect(screen.getByRole('button', { name: 'Selecting...' })).toBeDisabled();
});
