import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { OnboardingStoryToneSelection } from "./OnboardingStoryToneSelection";

vi.mock("framer-motion", async () => {
  const React = await import("react");

  const motion = new Proxy(
    {},
    {
      get: (_target, key) => {
        const tag = typeof key === "string" ? key : "div";
        return ({ children, ...props }: any) => React.createElement(tag, props, children);
      },
    },
  );

  return { motion };
});

describe("OnboardingStoryToneSelection", () => {
  it("submits the initially selected story tone", () => {
    const onComplete = vi.fn();

    render(<OnboardingStoryToneSelection onComplete={onComplete} initialTone="epic_adventure" />);

    expect(screen.getByRole("button", { name: /Epic Adventure/i })).toHaveAttribute("data-selected", "true");
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    expect(screen.getByText(/This shapes your Episodes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(onComplete).toHaveBeenCalledWith({
      storyTone: "epic_adventure", relationshipPreference: "friendship",
    });
  });

  it("lets the user change the tone and go back", () => {
    const onComplete = vi.fn();
    const onBack = vi.fn();

    render(
      <OnboardingStoryToneSelection
        onComplete={onComplete}
        onBack={onBack}
        initialTone="epic_adventure"
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /Whimsical & Playful/i }));
    fireEvent.click(screen.getByRole("button", { name: "Back" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));

    expect(onBack).toHaveBeenCalled();
    expect(onComplete).toHaveBeenCalledWith({
      storyTone: "whimsical_playful", relationshipPreference: "friendship",
    });
  });

  it("keeps all six story choices available and announces the selected mood", () => {
    render(<OnboardingStoryToneSelection onComplete={vi.fn()} initialTone="epic_adventure" />);
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(5);
    expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(1);
    expect(screen.getByText("Your story: Epic Adventure")).toHaveAttribute("aria-live", "polite");
  });
});

it('keeps romance a separate explicit choice even with Romantic Fantasy selected',()=>{
 const done=vi.fn();render(<OnboardingStoryToneSelection initialTone="romantic_fantasy" onComplete={done}/>);
 expect(screen.getByLabelText('Friendship & found family')).toBeChecked();
 fireEvent.click(screen.getByRole('button',{name:'Continue'}));
 expect(done).toHaveBeenLastCalledWith({storyTone:'romantic_fantasy',relationshipPreference:'friendship'});
 fireEvent.click(screen.getByLabelText('Open to romance for my adult traveler'));
 fireEvent.click(screen.getByRole('button',{name:'Continue'}));
 expect(done).toHaveBeenLastCalledWith({storyTone:'romantic_fantasy',relationshipPreference:'romance'});
});
it('restores the chosen relationship direction on returning to onboarding',()=>{
 render(<OnboardingStoryToneSelection initialRelationship="romance" onComplete={vi.fn()}/>);
 expect(screen.getByLabelText('Open to romance for my adult traveler')).toBeChecked();
});
