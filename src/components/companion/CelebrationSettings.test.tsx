import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { CelebrationSettings } from "./CelebrationSettings";
import { DEFAULT_CELEBRATION_PREFERENCES } from "@/shared/dailyCelebration";
describe("evening message consent",()=>{
  it("keeps old-server settings usable before the consent migration",()=>{
    render(<CelebrationSettings value={{...DEFAULT_CELEBRATION_PREFERENCES,ai_messages:undefined}} busy={false} onChange={vi.fn()} onReset={vi.fn()}/>);
    expect(screen.queryByRole("checkbox",{name:"Personalized recap text"})).not.toBeInTheDocument();
    expect(screen.getByRole("checkbox",{name:"Automatic evening moments"})).toBeInTheDocument();
  });
  it("defaults private and describes the actual external data use",()=>{
    const onChange=vi.fn();
    render(<CelebrationSettings value={DEFAULT_CELEBRATION_PREFERENCES} busy={false} onChange={onChange} onReset={vi.fn()}/>);
    const toggle=screen.getByRole("checkbox",{name:"Personalized recap text"});
    expect(toggle).not.toBeChecked();expect(screen.getByText(/OpenAI receives your progress totals/)).toBeInTheDocument();
    fireEvent.click(toggle);expect(onChange).toHaveBeenCalledWith({ai_messages:true});
  });
  it("supports revocation and blocks changes while saving",()=>{
    const onChange=vi.fn();const props={value:{...DEFAULT_CELEBRATION_PREFERENCES,ai_messages:true},busy:false,onChange,onReset:vi.fn()};
    const {rerender}=render(<CelebrationSettings {...props}/>);
    fireEvent.click(screen.getByRole("checkbox",{name:"Personalized recap text"}));
    expect(onChange).toHaveBeenCalledWith({ai_messages:false});
    rerender(<CelebrationSettings {...props} busy/>);
    expect(screen.getByRole("checkbox",{name:"Personalized recap text"})).toBeDisabled();
  });
});
