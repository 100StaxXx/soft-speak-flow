import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { StoryPrologue } from "./StoryPrologue";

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

  return {
    motion,
    AnimatePresence: ({ children }: { children: unknown }) => <>{children}</>,
    useReducedMotion: () => false,
  };
});

vi.mock("@/components/LegalDocumentViewer", () => ({
  LegalDocumentViewer: () => null,
}));

describe("StoryPrologue", () => {
  it("requires a valid name, age confirmation, and legal acceptance before continuing", () => {
    const onComplete = vi.fn();

    render(<StoryPrologue onComplete={onComplete} />);

    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    const next = screen.getByRole('button',{name:'Continue'});
    expect(next).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox',{name:'Your name'}),{target:{value:'N'}});
    expect(next).toBeDisabled();
    fireEvent.change(screen.getByRole('textbox',{name:'Your name'}),{target:{value:'  Nova  '}});
    fireEvent.click(screen.getByRole('button',{name:'Continue'}));
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.getByRole('button',{name:/begin my journey/i})).toBeDisabled();
    fireEvent.click(screen.getByRole('checkbox',{name:/13\+ and agree to the terms/i}));
    fireEvent.click(screen.getByRole('button',{name:/begin my journey/i}));
    expect(onComplete).toHaveBeenCalledWith("Nova", {stories:false,photo:false,notifications:true,learning:false});
  });

  it.each([true, false])("saves the combined optional choice as %s without changing push defaults", (allow) => {
    const onComplete = vi.fn();
    render(<StoryPrologue onComplete={onComplete} />);
    fireEvent.change(screen.getByRole('textbox',{name:'Your name'}), { target: { value: "Nova" } });
    fireEvent.click(screen.getByRole('button',{name:'Continue'}));
    fireEvent.click(screen.getByRole("checkbox", { name: /13\+ and agree to the terms/i }));
    const choice = screen.getByRole("checkbox", { name: /personalize my experience/i });
    expect(choice).not.toBeChecked();
    fireEvent.click(choice);
    if (!allow) fireEvent.click(screen.getByRole("checkbox", { name: /personalize my experience/i }));
    expect(screen.queryByText(/notify me when my episode/i)).not.toBeInTheDocument();
    expect(choice).toHaveAttribute("aria-describedby", "personalization-description");
    expect(document.getElementById("personalization-description")).toHaveTextContent(/sent to OpenAI/);
    fireEvent.click(screen.getByRole("button", { name: /begin my journey/i }));
    expect(onComplete).toHaveBeenCalledWith("Nova", {
      stories: allow, photo: allow, learning: allow, notifications: true,
    });
  });

});
