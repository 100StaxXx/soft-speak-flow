import { render,screen,fireEvent,waitFor } from '@testing-library/react';
import { beforeEach,it,expect,vi } from 'vitest';
import { QuestComposerButton } from './QuestComposerButton';
const mocks=vi.hoisted(()=>({add:vi.fn(),check:vi.fn(),saved:vi.fn()}));
vi.mock('@/hooks/useTaskMutations',()=>({useTaskMutations:()=>({addTask:mocks.add,isAdding:false})}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'user'}})}));
vi.mock('@/hooks/useCalendarIntegrations',()=>({useCalendarIntegrations:()=>({connections:[],settings:null,isLoading:false})}));
vi.mock('@/hooks/useQuestScheduleGuard',()=>({useQuestScheduleGuard:()=>({checkSchedule:mocks.check,conflictDialog:null})}));
vi.mock('@/components/AddQuestSheet',()=>({AddQuestSheet:({open,onAdd}:any)=>open?<button onClick={()=>onAdd({text:'Biology',taskDate:'2026-10-27',scheduledTime:'08:00',estimatedDuration:180,difficulty:'easy',keepTimeFixed:true,recurrencePattern:'custom',recurrenceDays:[0,2,4],subtasks:[],attachments:[],creationSource:'manual'})}>Save class</button>:null}));
beforeEach(()=>{vi.clearAllMocks();mocks.add.mockResolvedValue({id:'new'});mocks.check.mockImplementation(async draft=>draft);});
it('creates a fixed recurring class through the ordinary quest mutation',async()=>{
 render(<QuestComposerButton onSaved={mocks.saved}/>);fireEvent.click(screen.getByRole('button',{name:'Add quest'}));fireEvent.click(screen.getByRole('button',{name:'Save class'}));
 await waitFor(()=>expect(mocks.add).toHaveBeenCalledWith(expect.objectContaining({taskText:'Biology',taskDate:'2026-10-27',scheduledTime:'08:00',estimatedDuration:180,recurrencePattern:'custom',recurrenceDays:[0,2,4],keepTimeFixed:true})));
 expect(mocks.saved).toHaveBeenCalledOnce();
});
it('does not create a quest when schedule review is cancelled',async()=>{
 mocks.check.mockResolvedValue(null);render(<QuestComposerButton onSaved={mocks.saved}/>);fireEvent.click(screen.getByRole('button',{name:'Add quest'}));fireEvent.click(screen.getByRole('button',{name:'Save class'}));
 await waitFor(()=>expect(mocks.check).toHaveBeenCalledOnce());expect(mocks.add).not.toHaveBeenCalled();expect(mocks.saved).not.toHaveBeenCalled();
});
