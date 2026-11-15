import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EpisodeReader } from './EpisodeReader';
import type { Episode } from '@/shared/seasonalEpisodes';
const mocks=vi.hoisted(()=>({action:vi.fn().mockResolvedValue({}),adjacent:vi.fn().mockResolvedValue(null),original:vi.fn()}));
vi.mock('./useStorybook',()=>({storyAction:mocks.action,loadAdjacentChapter:mocks.adjacent,loadOriginalBook:mocks.original,useStoryImage:(path?:string)=>({data:path?`https://example.test/${path}`:null})}));
vi.mock('./StoryMotion',()=>({StoryBookCover:({title,onOpen}:{title:string;onOpen:()=>void})=><button onClick={onOpen}>Open your book: {title}</button>,StoryMotion:({children}:{children:React.ReactNode})=><>{children}</>}));
const episode:Episode={id:'book',arc_id:'arc',kind:'daily',status:'ready',title:'The lantern',cycle_key:'day',window_start:'2026-10-26T00:00Z',window_end:'2026-10-26T23:00Z',facts:[],script:null,position:0,pages:[{text:'First page.',scene:'Forest',evidence_ids:[]},{text:'Second page.',scene:'Clearing',evidence_ids:[]}]};
function Location(){const l=useLocation();return <output data-testid="route">{JSON.stringify({pathname:l.pathname,state:l.state})}</output>;}
describe('Episode reader',()=>{
 it('opens, finishes, then launches tomorrow in the existing Planner for review',async()=>{
  const close=vi.fn();render(<MemoryRouter><EpisodeReader episode={episode} timezone="UTC" onClose={close} onUpdated={()=>{}}/><Location/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));expect(screen.getByText('First page.')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Shape tomorrow'})).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Next page'}));fireEvent.click(screen.getByRole('button',{name:'Finish Episode'}));
  await waitFor(()=>expect(mocks.action).toHaveBeenCalledWith('read',{id:'book',position:1,finished:true}));
  fireEvent.click(screen.getByRole('button',{name:'Shape tomorrow'}));
  const route=JSON.parse(screen.getByTestId('route').textContent!);expect(route.pathname).toBe('/journeys');expect(route.state.companionPlannerLaunchIntent.starterIntent).toBe('briefing_followup');expect(route.state.companionPlannerLaunchIntent.message).toBe('Prepare me for tomorrow');expect(close).toHaveBeenCalled();
 });
 it('shows the next scheduled check on the final page before the reader chooses a direction',()=>{
  render(<MemoryRouter><EpisodeReader episode={{...episode,position:1}} timezone="America/Los_Angeles"
    storyStatus={{state:'scheduled',title:'Next story check: Tue, Nov 10, 9:15 PM PST',description:'Quiet days don’t add a chapter automatically.',action:'continue'}}
    onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  expect(screen.queryByText('First page.')).not.toBeInTheDocument();
  expect(screen.getByText('Second page.')).toBeVisible();
  expect(screen.getByRole('region',{name:'Episode schedule'})).toHaveTextContent('Nov 10, 9:15 PM PST');
 });
 it('shows the saved path and its consequence without a character repair action',async()=>{
  const script={title:episode.title,pages:episode.pages,continuity:'',arc_title:'',arc_summary:'',evolution_signals:[],choices:[
   {id:'rest',label:'Rest by the gate',consequence:'The gatekeeper joins you.'},
   {id:'walk',label:'Follow the river',consequence:'The river leads east.'},
  ]};
  render(<MemoryRouter><EpisodeReader episode={{...episode,script,position:1,finished_at:'2026-10-26T23:00Z'}} timezone="UTC" onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:'Rest by the gate'}));
  const selected=await screen.findByRole('button',{name:/Rest by the gate ✓/,pressed:true});
  expect(selected).toBeDisabled();
  expect(screen.getByRole('button',{name:'Follow the river',pressed:false})).toBeDisabled();
  expect(screen.getByText('The gatekeeper joins you.')).toBeVisible();
  expect(screen.queryByRole('button',{name:/repair character consistency/i})).not.toBeInTheDocument();
 });
 it('keeps sample books clearly labeled and never writes reading progress',()=>{
  mocks.action.mockClear();render(<MemoryRouter><EpisodeReader episode={episode} timezone="UTC" sample onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  expect(screen.getByText('A preview of the experience. This is not your personal story.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));fireEvent.click(screen.getByRole('button',{name:'Next page'}));fireEvent.click(screen.getByRole('button',{name:'Finish Episode'}));expect(mocks.action).not.toHaveBeenCalled();
 });
});

describe('one illustration with the full story',()=>{
 it('shows only the selected page with its shared illustration on every turn',()=>{
  const pages=Array.from({length:6},(_,i)=>({text:`Complete story page ${i+1}.`,scene:`Scene ${i+1}`,evidence_ids:[],image_path:'episode/cover.png'}));
  render(<MemoryRouter><EpisodeReader episode={{...episode,pages}} timezone="UTC" onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  expect(screen.getByRole('img',{name:'Scene 1'})).toBeInTheDocument();
  for(let i=0;i<6;i++){
   expect(screen.getByText(pages[i].text)).toBeInTheDocument();
   expect(screen.getByText(`Page ${i+1} of 6`)).toBeInTheDocument();
   expect(screen.getByRole('img',{name:'Scene 1'})).toBeVisible();
   for(const other of pages.filter(p=>p!==pages[i]))expect(screen.queryByText(other.text)).not.toBeInTheDocument();
   if(i<5)fireEvent.click(screen.getByRole('button',{name:'Next page'}));
  }
  expect(screen.getByRole('button',{name:'Finish Episode'})).toBeInTheDocument();
  for(let i=5;i>0;i--)fireEvent.click(screen.getByRole('button',{name:'Previous'}));
  expect(screen.getByRole('img',{name:'Scene 1'})).toBeInTheDocument();
 });
 it('resumes a bookmarked page with the Episode illustration when only the opening page has an image path',()=>{
  const pages=[{...episode.pages[0],image_path:'episode/cover.png'},episode.pages[1]];
  render(<MemoryRouter><EpisodeReader episode={{...episode,pages,position:1}} timezone="UTC" onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  expect(screen.getByRole('img',{name:'Forest'})).toBeVisible();
  expect(screen.getByText('Second page.')).toBeVisible();
  expect(screen.queryByText('First page.')).not.toBeInTheDocument();
 });
 it('keeps separate illustrations on older books',()=>{
  const pages=episode.pages.map((p,i)=>({...p,image_path:`old/page-${i}.png`}));
  render(<MemoryRouter><EpisodeReader episode={{...episode,pages}} timezone="UTC" onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  expect(screen.getByRole('img',{name:'Forest'})).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Next page'}));
  expect(screen.getByRole('img',{name:'Clearing'})).toBeInTheDocument();
 });
});

const previous:Episode={...episode,id:'previous',title:'The earlier adventure',window_end:'2026-10-25T23:00Z',position:1,finished_at:'2026-10-25T23:30Z',pages:[{text:'Earlier opening.',scene:'',evidence_ids:[]},{text:'Earlier ending.',scene:'',evidence_ids:[]}]};
function ConnectedReader(){
 const [book,setBook]=useState(episode),[startOpen,setStartOpen]=useState(false);
 return <EpisodeReader key={book.id} episode={book} timezone="UTC" startOpen={startOpen} onClose={()=>{}} onUpdated={()=>{}} onOpenChapter={next=>{setBook(next);setStartOpen(true);}}/>;
}
describe('chapter navigation',()=>{
 beforeEach(()=>{
  mocks.action.mockReset().mockResolvedValue({});
  mocks.adjacent.mockReset().mockImplementation(async(book:Episode,direction:string)=>book.id===episode.id?(direction==='previous'?previous:null):(direction==='next'?episode:null));
  mocks.original.mockReset().mockImplementation(async(id:string)=>id===previous.id?previous:episode);
 });
 it('opens directly to the requested chapter even when an earlier chapter is available',async()=>{
  render(<MemoryRouter><ConnectedReader/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Previous chapter'})).toBeEnabled());
  expect(screen.getByRole('dialog')).toHaveAccessibleName(episode.title);
  expect(screen.getByText('First page.')).toBeVisible();
  expect(screen.queryByText(previous.title)).not.toBeInTheDocument();
  expect(screen.queryByText('Earlier opening.')).not.toBeInTheDocument();
  expect(screen.queryByText('Earlier ending.')).not.toBeInTheDocument();
  expect(mocks.action).not.toHaveBeenCalled();
 });
 it('moves backward and forward inside the open book using each chapter bookmark',async()=>{
  render(<MemoryRouter><ConnectedReader/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Previous chapter'})).toBeEnabled());
  expect(screen.getByRole('button',{name:'Next chapter'})).toBeDisabled();
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Episode finished'})).toBeVisible());
  expect(screen.queryByRole('button',{name:/Open your book/})).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Episode finished'})).toBeInTheDocument();
  expect(screen.getByText('Earlier ending.')).toBeVisible();
  expect(screen.queryByText('First page.')).not.toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Previous chapter'})).toBeDisabled();
  await waitFor(()=>expect(screen.getByRole('button',{name:'Next chapter'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Next chapter'}));
  expect(await screen.findByText('First page.')).toBeInTheDocument();
  expect(screen.queryByRole('button',{name:'Episode finished'})).not.toBeInTheDocument();
  expect(mocks.action).not.toHaveBeenCalled();
 });
 it('waits for page progress before changing chapters and never finishes it automatically',async()=>{
  let finishSave!:()=>void;
  mocks.action.mockImplementationOnce(()=>new Promise<void>(resolve=>{finishSave=resolve;}));
  render(<MemoryRouter><ConnectedReader/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Previous chapter'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Next page'}));
  await waitFor(()=>expect(mocks.action).toHaveBeenCalledWith('read',{id:'book',position:1,finished:false}));
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  expect(mocks.original).not.toHaveBeenCalled();
  expect(screen.getByRole('button',{name:'Previous chapter'})).toBeDisabled();
  finishSave();
  await waitFor(()=>expect(screen.getByRole('dialog')).toHaveAccessibleName('The earlier adventure'));
  fireEvent.click(screen.getByRole('button',{name:'Previous'}));
  await waitFor(()=>expect(mocks.action).toHaveBeenCalledWith('read',{id:'previous',position:0,finished:false}));
  expect(mocks.action).not.toHaveBeenCalledWith('read',expect.objectContaining({finished:true}));
 });
 it('keeps the current chapter open on a load failure and allows retry',async()=>{
  mocks.adjacent.mockRejectedValueOnce(new Error('offline'));
  render(<MemoryRouter><ConnectedReader/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Chapters could not load');
  expect(screen.getByText('First page.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Try again'}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Previous chapter'})).toBeEnabled());
  mocks.original.mockRejectedValueOnce(new Error('offline'));
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('This chapter could not open');
  expect(screen.getByText('First page.')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  await waitFor(()=>expect(screen.getByRole('dialog')).toHaveAccessibleName('The earlier adventure'));
 });
 it('retries an unsynced bookmark before leaving and stays put until it can save',async()=>{
  mocks.action.mockRejectedValue(new Error('offline'));
  render(<MemoryRouter><ConnectedReader/></MemoryRouter>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));
  await waitFor(()=>expect(screen.getByRole('button',{name:'Previous chapter'})).toBeEnabled());
  fireEvent.click(screen.getByRole('button',{name:'Next page'}));
  expect(await screen.findByText(/Reading progress could not sync/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  expect(await screen.findByRole('alert')).toHaveTextContent('Your place could not be saved');
  expect(screen.getByText('Second page.')).toBeInTheDocument();
  expect(mocks.original).not.toHaveBeenCalled();
  mocks.action.mockResolvedValue({});
  fireEvent.click(screen.getByRole('button',{name:'Previous chapter'}));
  await waitFor(()=>expect(screen.getByRole('dialog')).toHaveAccessibleName('The earlier adventure'));
  expect(mocks.action).toHaveBeenLastCalledWith('read',{id:'book',position:1,finished:false});
 });
 it.each([{sample:true},{episode:{...episode,superseded_by:'replacement'}}])('does not connect samples or archived versions to the live chapters %#',props=>{
  render(<MemoryRouter><EpisodeReader episode={episode} {...props} timezone="UTC" startOpen onOpenChapter={()=>{}} onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
  expect(screen.queryByRole('navigation',{name:'Chapter navigation'})).not.toBeInTheDocument();
  expect(mocks.adjacent).not.toHaveBeenCalled();
 });
});

it('keeps the bookmark while browsing notes and reveals only published details reached in the story', async () => {
 mocks.action.mockClear();
 const book:Episode = {...episode, companion_name:'Luma', arc_cast:[{name:'Oriel',form:'Bell keeper',visual:'Silver chimes'}],
  pages:[{text:'Luma waited at the gates.',scene:'Night',evidence_ids:[]},{text:'Oriel opened the gate.',scene:'Morning',evidence_ids:[]}],
  script:{title:'Gate',arc_title:'Harbor',arc_summary:'',continuity:'',pages:[],choices:[],evolution_signals:[],story_state:{
    location:'Beyond the gate',established_objects:[{name:'Key',detail:'The key now turns.'}],open_threads:[],resolved_threads:[],
    planned_beats:[{id:'next',setup:'Hidden twist',possible_payoff:'A future ending'}]}}};
 render(<MemoryRouter><EpisodeReader episode={book} startOpen settingId="lantern_harbor" timezone="UTC" onClose={()=>{}} onUpdated={()=>{}}/></MemoryRouter>);
 const tab=(name:string)=>fireEvent.mouseDown(screen.getByRole('tab',{name}),{button:0});
 tab('Characters');
 expect(await screen.findByRole('heading',{name:'Luma'})).toBeVisible();
 expect(screen.queryByRole('heading',{name:'Oriel'})).toBeNull();
 tab('Setting');
 expect(screen.getByRole('heading',{name:'Lantern harbor'})).toBeVisible();
 expect(screen.queryByText('Beyond the gate')).toBeNull();
 tab('Story');expect(screen.getByText('Page 1 of 2')).toBeVisible();
 expect(mocks.action).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole('button',{name:'Next page'}));
 tab('Setting');expect(screen.getByText('Beyond the gate')).toBeVisible();
 expect(screen.queryByText(/Hidden twist/)).toBeNull();
 tab('Characters');expect(screen.getByRole('heading',{name:'Oriel'})).toBeVisible();
 tab('Story');expect(screen.getByText('Page 2 of 2')).toBeVisible();
});
