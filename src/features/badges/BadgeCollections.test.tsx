import {cleanup,fireEvent,render,screen,within} from '@testing-library/react';
import {afterEach,beforeEach,describe,it,expect,vi} from 'vitest';
import type {BadgeCollection} from '@/shared/badgeActivity';
const mocks=vi.hoisted(()=>({data:null as BadgeCollection|null,isError:false,isLoading:false,act:vi.fn(),refetch:vi.fn()}));
vi.mock('./useBadgeCollection',()=>({useBadgeCollection:()=>mocks}));
import {BadgeCollections} from './BadgeCollections';
import {BadgeActivityForm} from './BadgeActivityForm';
afterEach(cleanup);
beforeEach(()=>{mocks.isError=false;mocks.act.mockReset().mockResolvedValue({});mocks.data={items:Array.from({length:20},(_,i)=>({id:`cosmiq_badge_01_${String(i+1).padStart(2,'0')}`,name:`Badge ${i+1}`,category:'Questcraft',requirement:'Complete fifty quests across twenty days.',difficulty:'Mastery',earnedAt:null,progress:0})),favorites:[],projects:[],today:'2026-10-30'};});
describe('badge collection presentation',()=>{
 it('shows a short next shelf, never a global completion denominator',()=>{render(<BadgeCollections/>);expect(screen.getAllByRole('button',{name:/Badge \d+, Mastery/})).toHaveLength(12);expect(screen.queryByText(/120/)).not.toBeInTheDocument();expect(screen.queryByText('Domestic Dragon')).not.toBeInTheDocument();});
 it('opens requirements and keeps long text in the detail dialog',()=>{render(<BadgeCollections/>);fireEvent.click(screen.getByRole('button',{name:'Badge 1, Mastery'}));expect(within(screen.getByRole('dialog')).getByText(/Complete fifty/)).toBeVisible();});
 it('shows earned favorites and prevents a fourth selection',()=>{mocks.data!.items.slice(0,4).forEach(x=>x.earnedAt='2026-10-30T12:00:00Z');mocks.data!.favorites=mocks.data!.items.slice(0,3).map(x=>x.id);render(<BadgeCollections/>);fireEvent.click(screen.getByRole('button',{name:'Badge 4, earned'}));expect(screen.getByRole('button',{name:'Add to favorites'})).toBeDisabled();});
 it('shows refresh failure without inventing a fresh empty collection',()=>{mocks.isError=true;render(<BadgeCollections/>);expect(screen.getByText(/could not refresh/)).toBeVisible();expect(screen.queryByText('Paths to explore')).toBeNull();});
 it('logs against a stable project and sends cumulative pages',async()=>{
  render(<BadgeActivityForm projects={[{id:'book-id',title:'My book',category:'learning',tag:'book',created_at:'2026-10-01'}]} today="2026-10-30" act={mocks.act}/>);
  fireEvent.change(screen.getByLabelText('Project or activity'),{target:{value:'book-id'}});
  fireEvent.change(screen.getByLabelText('What did you do?'),{target:{value:'progress'}});
  fireEvent.change(screen.getByLabelText('Total so far'),{target:{value:'120'}});
  fireEvent.click(screen.getByRole('button',{name:'Save progress'}));
  expect(await screen.findByText(/Saved. Your collection/)).toBeVisible();
  expect(mocks.act).toHaveBeenCalledExactlyOnceWith('log',{project_id:'book-id',day:'2026-10-30',kind:'progress',unit:'pages',amount:120});
 });
});
