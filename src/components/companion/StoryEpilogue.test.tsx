import {fireEvent,render,screen} from '@testing-library/react';
import {beforeEach,describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({query:vi.fn(),data:{milestones:[{id:'m',title:'Finish my first 5K'}],choices:[{id:'c',option_label:'Return the compass'}]},error:null as Error|null}));
vi.mock('@tanstack/react-query',()=>({useQuery:(args:any)=>{mocks.query(args);return {data:args.enabled?mocks.data:undefined,error:mocks.error,isLoading:false};}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{}}));
import {StoryEpilogue} from './StoryEpilogue';
const postcards:any[]=[{id:'p',chapter_number:1,image_url:'art.png',location_name:'Quiet shore',story_metadata:{consequences:[{memory_id:'m',summary:'Returned the compass',evidence:'The traveler unfolded the map and smiled.',resolved:true}]}}];
beforeEach(()=>{mocks.query.mockClear();mocks.error=null;});
const open=()=>{const details=screen.getByText(/Your epilogue/).closest('details')!;details.open=true;fireEvent(details,new Event('toggle'));};
describe('earned epilogue',()=>{
 it('loads only when opened and lists actual accomplishments, choices and resolution evidence',()=>{render(<StoryEpilogue epicId="e" userId="u" postcards={postcards}/>);expect(mocks.query.mock.lastCall?.[0].enabled).toBe(false);open();expect(mocks.query.mock.lastCall?.[0].enabled).toBe(true);expect(screen.getByText('Finish my first 5K')).toBeVisible();expect(screen.getByText('Return the compass')).toBeVisible();expect(screen.getByText('The traveler unfolded the map and smiled.')).toBeVisible();expect(screen.queryByText(/boss defeated/i)).toBeNull();});
 it('preserves access to the earned scene if accomplishment lookup fails',()=>{mocks.error=new Error('offline');render(<StoryEpilogue epicId="e" userId="u" postcards={postcards}/>);open();expect(screen.getByRole('status')).toHaveTextContent(/saved chapters are still here/);expect(screen.getByAltText('Quiet shore')).toHaveAttribute('src','art.png');});
});
