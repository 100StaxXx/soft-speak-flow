import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { DraftMilestones } from "./DraftMilestones";
import type { JourneyMilestone, JourneyRitual } from "@/hooks/useJourneySchedule";

it("edits the actual target and flags an impossible session count without moving it", () => {
  const ritual: JourneyRitual = {id:"cook",title:"Wednesday cooking",description:"",frequency:"weekly",customDays:[2],difficulty:"easy"};
  const original: JourneyMilestone = {id:"goal",title:"Cook dinner",description:"Prepare a meal",targetDate:"2026-11-11",phaseName:"Practice",phaseOrder:1,isPostcardMilestone:false,milestonePercent:100};
  function Review() {
    const [items,setItems] = useState([original]);
    return <DraftMilestones milestones={items} rituals={[ritual]} start="2026-11-09" end="2026-11-30" onChange={setItems}/>;
  }
  render(<Review/>);
  fireEvent.click(screen.getByRole("button",{name:/Cook dinner.*Edit/}));
  fireEvent.change(screen.getByLabelText("Name"),{target:{value:"Cook two dinners"}});
  fireEvent.click(screen.getByLabelText("Wednesday cooking"));
  fireEvent.click(screen.getByLabelText("Complete after a set number of ritual check-ins"));
  fireEvent.change(screen.getByLabelText("Total sessions since campaign start"),{target:{value:"2"}});
  expect(screen.getByRole("alert")).toHaveTextContent("earliest date that fits is 2026-11-18");
  expect(screen.getByLabelText("Target date")).toHaveValue("2026-11-11");
  fireEvent.change(screen.getByLabelText("Target date"),{target:{value:"2026-11-18"}});
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("button",{name:/Cook two dinners.*Edit/})).toBeInTheDocument();
});

