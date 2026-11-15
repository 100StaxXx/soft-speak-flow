import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { QuestInboxSection } from "@/components/QuestInboxSection";

const openQuestLocationMock = vi.fn();

vi.mock("@/utils/questLocationLinks", async () => {
  const actual = await vi.importActual<typeof import("@/utils/questLocationLinks")>("@/utils/questLocationLinks");
  return {
    ...actual,
    openQuestLocation: (...args: Parameters<typeof actual.openQuestLocation>) => openQuestLocationMock(...args),
  };
});

describe("QuestInboxSection", () => {
  beforeEach(() => {
    openQuestLocationMock.mockClear();
  });

  it("offers the optional add action without changing the collapsed Inbox", () => {
    const onAddQuest = vi.fn();
    const props = { tasks: [], isLoading: false, onExpandedChange: vi.fn(), onToggleQuest: vi.fn(), onEditQuest: vi.fn(), onDeleteQuest: vi.fn(), onAddQuest };
    const { rerender } = render(<QuestInboxSection {...props} isExpanded={false} />);
    expect(screen.queryByRole("button", { name: "Add a quest" })).not.toBeInTheDocument();
    rerender(<QuestInboxSection {...props} isExpanded />);
    expect(screen.getByTestId("journeys-inbox-section")).toHaveClass("quest-storybook");
    fireEvent.click(screen.getByRole("button", { name: "Add a quest" }));
    expect(onAddQuest).toHaveBeenCalledOnce();
  });

  it("keeps long titles readable and gives complete, edit, and delete full-sized controls", () => {
    const quest = { id: "long", task_text: "Plan the next little adventure with a long title that should wrap naturally on a phone", completed: false };
    const onToggleQuest = vi.fn(), onEditQuest = vi.fn(), onDeleteQuest = vi.fn();
    render(<QuestInboxSection tasks={[quest]} isLoading={false} isExpanded onExpandedChange={vi.fn()}
      onToggleQuest={onToggleQuest} onEditQuest={onEditQuest} onDeleteQuest={onDeleteQuest} />);
    expect(screen.getByText(quest.task_text)).toHaveClass("break-words");
    expect(screen.getByText(quest.task_text)).not.toHaveClass("truncate");
    for (const name of ["Mark quest complete", "Edit quest", "Delete quest"]) {
      expect(screen.getByRole("button", { name })).toHaveClass("quest-storybook-inbox-action");
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(onToggleQuest).toHaveBeenCalledWith("long", true);
    expect(onEditQuest).toHaveBeenCalledWith(quest);
    expect(onDeleteQuest).toHaveBeenCalledWith("long");
  });

  it("can collapse the full list back to its four-quest preview", () => {
    const tasks = Array.from({ length: 6 }, (_, index) => ({ id: `${index}`, task_text: `Quest ${index + 1}`, completed: false }));
    render(<QuestInboxSection tasks={tasks} isLoading={false} isExpanded onExpandedChange={vi.fn()}
      onToggleQuest={vi.fn()} onEditQuest={vi.fn()} onDeleteQuest={vi.fn()} />);
    expect(screen.queryByText("Quest 5")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show 2 more quests" }));
    expect(screen.getByText("Quest 6")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.queryByText("Quest 5")).not.toBeInTheDocument();
  });

  it("renders as a compact dropdown until the header is expanded", () => {
    const onExpandedChange = vi.fn();
    const quest = {
      id: "inbox-1",
      task_text: "Email Alex",
      completed: false,
    };

    const { rerender } = render(
      <QuestInboxSection
        tasks={[quest]}
        isLoading={false}
        isExpanded={false}
        onExpandedChange={onExpandedChange}
        onToggleQuest={vi.fn()}
        onEditQuest={vi.fn()}
        onDeleteQuest={vi.fn()}
      />,
    );

    expect(screen.getByText("Inbox")).toBeInTheDocument();
    expect(screen.getByText("1")).toBeInTheDocument();
    expect(screen.queryByText("Plan Inbox")).not.toBeInTheDocument();
    expect(screen.queryByText(/Quests without an assigned time yet/i)).not.toBeInTheDocument();
    expect(screen.queryByText("Email Alex")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /expand inbox section/i }));

    expect(onExpandedChange).toHaveBeenCalledWith(true);

    rerender(
      <QuestInboxSection
        tasks={[quest]}
        isLoading={false}
        isExpanded
        onExpandedChange={onExpandedChange}
        onToggleQuest={vi.fn()}
        onEditQuest={vi.fn()}
        onDeleteQuest={vi.fn()}
      />,
    );

    expect(screen.getByText("Email Alex")).toBeInTheDocument();
    expect(screen.getByText("No time assigned yet")).toBeInTheDocument();
  });

  it("opens inbox quest map actions without bubbling to parent controls", () => {
    const parentClick = vi.fn();
    const onToggleQuest = vi.fn();
    const onEditQuest = vi.fn();
    const onDeleteQuest = vi.fn();

    render(
      <div onClick={parentClick}>
        <QuestInboxSection
          tasks={[
            {
              id: "inbox-1",
              task_text: "Pick up city forms",
              completed: false,
              location: "City Hall",
            },
          ]}
          isLoading={false}
          isExpanded
          onExpandedChange={vi.fn()}
          onToggleQuest={onToggleQuest}
          onEditQuest={onEditQuest}
          onDeleteQuest={onDeleteQuest}
        />
      </div>,
    );

    fireEvent.click(screen.getByRole("button", { name: /open city hall in apple maps/i }));

    expect(openQuestLocationMock).toHaveBeenCalledWith("City Hall", "apple");
    expect(parentClick).not.toHaveBeenCalled();
    expect(onToggleQuest).not.toHaveBeenCalled();
    expect(onEditQuest).not.toHaveBeenCalled();
    expect(onDeleteQuest).not.toHaveBeenCalled();
  });
});
