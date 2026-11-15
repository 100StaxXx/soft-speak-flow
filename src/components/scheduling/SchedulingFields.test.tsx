import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it } from "vitest";
import { DurationPickerField } from "./DurationPickerField";
import { TimePickerField } from "./TimePickerField";
import { TimeRangePickerField } from "./TimeRangePickerField";

function TimeHarness({
  variant = "default",
}: {
  variant?: "default" | "quest-soft" | "compact";
}) {
  const [value, setValue] = useState<string | null>(null);

  return (
    <div>
      <TimePickerField
        value={value}
        onChange={setValue}
        placeholder="Time"
        ariaLabel="Harness time"
        variant={variant}
      />
      <div data-testid="time-state">{value ?? "none"}</div>
    </div>
  );
}

function DurationHarness({
  variant = "default",
}: {
  variant?: "default" | "quest-soft" | "compact";
}) {
  const [value, setValue] = useState<number | null>(30);

  return (
    <div>
      <DurationPickerField
        value={value}
        onChange={setValue}
        variant={variant}
      />
      <div data-testid="duration-state">{value ?? "none"}</div>
    </div>
  );
}

describe("TimePickerField", () => {
  it("dismisses outside taps without changing the chosen time and keeps inside interaction open", () => {
    render(<TimeHarness />);
    fireEvent.click(screen.getByRole("button", {name:"Time"}));
    const input = screen.getByLabelText("Harness time");
    fireEvent.pointerDown(input);
    fireEvent.change(input, {target:{value:"11:17"}});
    expect(input).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByTestId("time-state"));
    expect(screen.queryByLabelText("Harness time")).not.toBeInTheDocument();
    expect(screen.getByTestId("time-state")).toHaveTextContent("11:17");
    fireEvent.click(screen.getByRole("button", {name:"11:17 AM"}));
    expect(screen.getByLabelText("Harness time")).toHaveValue("11:17");
  });
  it("dismisses with Escape and returns focus to the time trigger", () => {
    render(<TimeHarness />);
    const trigger=screen.getByRole("button",{name:"Time"});
    fireEvent.click(trigger);
    fireEvent.keyDown(screen.getByLabelText("Harness time"),{key:"Escape"});
    expect(screen.queryByLabelText("Harness time")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
  it("closes the previous wheel when opening another time field", () => {
    render(<TimeRangePickerField startValue="09:00" endValue="10:00" onStartChange={()=>{}} onEndChange={()=>{}} />);
    const start=screen.getByRole("button",{name:"9:00 AM"}), end=screen.getByRole("button",{name:"10:00 AM"});
    fireEvent.click(start);fireEvent.pointerDown(end);fireEvent.click(end);
    expect(start).toHaveAttribute("aria-expanded","false");expect(end).toHaveAttribute("aria-expanded","true");
  });
  it("preserves exact manual time entry", () => {
    render(<TimeHarness />);

    fireEvent.click(screen.getByRole("button", { name: "Time" }));
    fireEvent.change(screen.getByLabelText("Harness time"), {
      target: { value: "11:17" },
    });

    expect(screen.getByTestId("time-state")).toHaveTextContent("11:17");
    expect(screen.getByRole("button", { name: "11:17 AM" })).toBeInTheDocument();
  });

  it("renders compact variant styling", () => {
    render(<TimeHarness variant="compact" />);

    expect(screen.getByRole("button", { name: "Time" })).toHaveClass("rounded-lg");
  });
});

describe("DurationPickerField", () => {
  it("updates from preset selections", () => {
    render(<DurationHarness />);

    fireEvent.click(screen.getByRole("button", { name: "30 min" }));
    fireEvent.click(screen.getByRole("button", { name: "45m" }));

    expect(screen.getByTestId("duration-state")).toHaveTextContent("45");
  });

  it("supports custom duration entry", () => {
    render(<DurationHarness variant="quest-soft" />);

    fireEvent.click(screen.getByRole("button", { name: "30 min" }));
    fireEvent.click(screen.getByRole("button", { name: "Custom" }));
    fireEvent.change(screen.getByPlaceholderText("Minutes"), {
      target: { value: "17" },
    });

    expect(screen.getByTestId("duration-state")).toHaveTextContent("17");
  });
});

describe("TimeRangePickerField", () => {
  it("renders both start and end pickers", () => {
    render(
      <TimeRangePickerField
        startValue="09:00"
        endValue="10:00"
        onStartChange={() => {}}
        onEndChange={() => {}}
      />,
    );

    expect(screen.getByRole("button", { name: "9:00 AM" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "10:00 AM" })).toBeInTheDocument();
  });
});
