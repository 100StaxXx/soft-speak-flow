import {render,screen,fireEvent,waitFor} from '@testing-library/react';
import {beforeEach,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({act:vi.fn(),data:{preferences:{character_mode:'photo'},characters:[{id:'current',mode:'photo',approved_at:'2026-10-27'}],episodes:[]} as any}));
vi.mock('./useStorybook',()=>({useStorybook:()=>({act:mocks.act,data:mocks.data,isSaving:false})}));
import {EpisodeRepair} from './EpisodeRepair';
beforeEach(()=>{mocks.act.mockReset().mockResolvedValue('new-book');mocks.data.episodes=[];});
it('requires an explicit avatar choice and keeps the original readable while queued',async()=>{
 render(<EpisodeRepair episode={{id:'original'} as any} onUpdated={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:'Repair character consistency'}));
 const avatar=screen.getByRole('checkbox');expect(avatar).not.toBeChecked();fireEvent.click(avatar);
 fireEvent.click(screen.getByRole('button',{name:'Create corrected version'}));
 await waitFor(()=>expect(mocks.act).toHaveBeenCalledWith({action:'repair',payload:{id:'original',use_current_character:true}}));
 expect(await screen.findByText(/Your original stays readable/)).toBeInTheDocument();expect(screen.getByRole('button',{name:'Repair queued'})).toBeDisabled();
});
it('does not queue a second repair while one is pending',()=>{
 mocks.data.episodes=[{repair_of:'original',status:'illustrating'}];render(<EpisodeRepair episode={{id:'original'} as any} onUpdated={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'Repair character consistency'}));expect(screen.getByRole('button',{name:'Repair queued'})).toBeDisabled();expect(mocks.act).not.toHaveBeenCalled();
});
