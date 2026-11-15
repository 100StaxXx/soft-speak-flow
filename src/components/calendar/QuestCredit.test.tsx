import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { QuestCredit, type QuestCreditFields } from "./QuestCredit";
import { ScheduledQuestCard } from "./ScheduledQuestCard";

const reading: QuestCreditFields = {
  completed: false, session_outcome: "partial", estimated_duration: 30, actual_time_spent: 15,
  agenda_milestone_credit: [
    {id:"minutes", title:"Read for 100 minutes", basis:"minutes", amount:15, current_value:45, target_value:100},
    {id:"sessions", title:"Finish five sessions", basis:"quest", amount:0, current_value:3, target_value:5},
  ],
};

describe("Reading credit on the Agenda card", () => {
  it("shows partial minutes on the timed card and explains each target in details", () => {
    render(<><ScheduledQuestCard id="read" title="Reading" timeLabel="8:15 PM" creditTask={reading}
      completed={false} active={false} narrow={false} ritual={false} compact xp={0} overlaps={0} onOpen={()=>{}} onComplete={()=>{}}/>
      <QuestCredit task={reading} detailed/></>);
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(screen.getByText("+15 min · 0 sessions")).toBeVisible();
    expect(screen.getByText("15/30 min")).toBeVisible();
    expect(screen.getByText("15 min credited from your check-in.")).toBeVisible();
    expect(screen.getByText("0 sessions credited. This target counts full sessions.")).toBeVisible();
    expect(screen.getByText("3 of 5 sessions")).toBeVisible();
    expect(screen.getByText("45 of 100 minutes")).toBeVisible();
  });
  it("distinguishes a dismissal from a skip and avoids inferring legacy minute grants", () => {
    const {rerender}=render(<QuestCredit task={{session_outcome:"dismissed",agenda_milestone_credit:[]}}/>);
    expect(screen.getByText("Unconfirmed · No credit")).toBeVisible();
    rerender(<QuestCredit detailed task={{...reading,agenda_milestone_credit:[{...reading.agenda_milestone_credit![0],amount:null}]}}/>);
    expect(screen.getByText(/original milestone credit is unknown/)).toBeVisible();
  });
});
