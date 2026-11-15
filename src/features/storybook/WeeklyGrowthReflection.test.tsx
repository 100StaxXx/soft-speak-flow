import {render,screen,fireEvent} from '@testing-library/react';
import {beforeEach,it,expect,vi} from 'vitest';
import {MemoryRouter} from 'react-router-dom';
import {WeeklyGrowthReflection} from './WeeklyGrowthReflection';
import {StatGrowthEvidence} from './StatGrowthEvidence';
import {summarizeGrowth} from './growthEvidence';
const mocks=vi.hoisted(()=>({query:{} as any,navigate:vi.fn(),image:vi.fn()}));
vi.mock('./useGrowthEvidence',()=>({useGrowthEvidence:()=>mocks.query}));
vi.mock('./useStorybook',()=>({useStoryImage:(path:string)=>{mocks.image(path);return {data:path?'signed-existing-art':undefined};}}));
vi.mock('react-router-dom',async importOriginal=>({...await importOriginal<any>(),useNavigate:()=>mocks.navigate}));
beforeEach(()=>{vi.clearAllMocks();mocks.query={data:{...summarizeGrowth([{id:'award',attribute:'creativity',amount_awarded:3,source_event:'creative_block_complete',source_key:'creative_block_complete:q',created_at:'2026-10-27T20:00:00Z'}],[{id:'q',task_text:'Paint a landscape',completed_at:'2026-10-27T20:00:00Z',parent_template_id:'recurring'}]),milestones:[{id:'m',title:'First Steps'}],window:{start:'2026-10-21T00:00:00Z',end:'2026-10-28T00:00:00Z',label:'Oct 21–Oct 27'}},refetch:vi.fn()};});
it('opens from the stat link, shows actual progress and opens existing verified Episode art',()=>{
 const book={id:'book',title:'The painted trail',status:'ready',window_end:'2026-10-27T22:00:00Z',pages:[{image_path:'book/page',identity_verified:true}]} as any;
 const onOpen=vi.fn();const view=render(<MemoryRouter><WeeklyGrowthReflection episodes={[book]} onOpen={onOpen}/></MemoryRouter>);
 expect(screen.queryByText('First Steps')).not.toBeInTheDocument();
 view.rerender(<MemoryRouter><WeeklyGrowthReflection episodes={[book]} onOpen={onOpen} initialOpen/></MemoryRouter>);
 expect(screen.getByText(/1 completed quest/)).toHaveTextContent('1 recurring commitment');
 expect(screen.getByText('Creativity · +3 direct points')).toBeInTheDocument();
 fireEvent.click(screen.getByRole('button',{name:'Open The painted trail'}));expect(onOpen).toHaveBeenCalledWith(book);
 fireEvent.click(screen.getByRole('button',{name:'Plan a next step'}));expect(mocks.navigate).toHaveBeenCalledWith('/journeys',expect.objectContaining({state:expect.any(Object)}));
});
it('does not reuse unverified, superseded or future artwork',()=>{
 const base={status:'ready',window_end:'2026-10-27T20:00:00Z',pages:[{image_path:'bad',identity_verified:false}]};
 render(<MemoryRouter><WeeklyGrowthReflection initialOpen episodes={[base,{...base,superseded_by:'new',pages:[{image_path:'old',identity_verified:true}]},{...base,window_end:'2026-12-01T00:00:00Z',pages:[{image_path:'future',identity_verified:true}]}] as any} onOpen={vi.fn()}/></MemoryRouter>);
 expect(screen.queryByRole('img')).not.toBeInTheDocument();
});
it('shows a retry instead of claiming zero progress when evidence cannot load',()=>{
 mocks.query={isError:true,refetch:vi.fn()};render(<MemoryRouter><WeeklyGrowthReflection initialOpen episodes={[]} onOpen={vi.fn()}/></MemoryRouter>);
 expect(screen.getByRole('alert')).toHaveTextContent('could not load');expect(screen.queryByText(/0 completed/)).not.toBeInTheDocument();fireEvent.click(screen.getByRole('button',{name:'Retry'}));expect(mocks.query.refetch).toHaveBeenCalledOnce();
});
it('shows real award evidence in stat details without inventing an evaluation of the user',()=>{
 render(<StatGrowthEvidence attribute="creativity"/>);expect(screen.getByText('Paint a landscape')).toBeInTheDocument();expect(screen.getByText(/3 direct points/)).toBeInTheDocument();expect(screen.getByText(/not a measurement of your abilities/)).toBeInTheDocument();
});
