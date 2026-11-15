import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';
import { DEFAULT_EPISODE_PREFERENCES, type Episode, type StoryState } from '@/shared/seasonalEpisodes';
import { Storybook, BookCard } from './Storybook';
const mocks=vi.hoisted(()=>({data:null as StoryState|null,act:vi.fn(),isError:false,isLoading:false}));
vi.mock('./useStorybook',()=>({useStorybook:()=>({data:mocks.data,act:mocks.act,isError:mocks.isError,isLoading:mocks.isLoading}),useStoryImage:()=>({}),loadBooks:vi.fn()}));
beforeEach(()=>{mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,enabled:true,ai_consent:true,character_setup_complete:true},arcs:[],episodes:[],characters:[]};mocks.act.mockReset();mocks.isError=false;mocks.isLoading=false;});
const openStory=()=>render(<MemoryRouter><Storybook/></MemoryRouter>);
const failed=()=>{mocks.data!.episodes=[{id:'opening',kind:'prologue',status:'error',pages:[]} as Episode];};

vi.mock('./WeeklyGrowthReflection',()=>({WeeklyGrowthReflection:()=> <p>Your week in the story</p>}));
vi.mock('./CompanionGrowthPaths',()=>({CompanionGrowthPaths:()=>null}));
vi.mock('./StoryMotion',()=>({StoryMotion:({children}:any)=>children}));
vi.mock('./EpisodeSettings',()=>({EpisodeSettings:()=>null}));
vi.mock('./EpisodeReader',()=>({EpisodeReader:({episode,startOpen}:{episode:Episode;startOpen:boolean})=>startOpen?<p>Reading {episode.title}</p>:null}));
it('keeps nightly Storybook and milestone keepsakes without the retired postcards entry',()=>{
 render(<MemoryRouter><Storybook/></MemoryRouter>);
 expect(screen.getByText('Your Storybook')).toBeInTheDocument();
 expect(screen.getByText('Milestone keepsakes · 0')).toBeInTheDocument();
 expect(screen.queryByText(/postcards/i)).not.toBeInTheDocument();
});

it('labels books with the same local day as their reader across UTC midnight',()=>{
 const episode={title:'Evening on the isles',kind:'daily',window_end:'2026-10-29T04:50:00Z',cycle_key:'2026-10-29 04:50',pages:[],position:0,finished_at:null} as unknown as Episode;
 render(<BookCard episode={episode} timezone="America/Los_Angeles" onOpen={()=>{}}/>);
 expect(screen.getByText('2026-10-28 · Open book')).toBeInTheDocument();
 expect(screen.queryByText('2026-10-29 · Open book')).not.toBeInTheDocument();
});

it('explains a fresh shelf without offering a retry',()=>{
 openStory();
 expect(screen.getByText('Your next chapter')).toBeInTheDocument();
 expect(screen.getByText(/Create one Episode per day/)).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:/try|retry/i})).not.toBeInTheDocument();
});
it('distinguishes a failed opening chapter and prevents duplicate retry taps',async()=>{
 failed();let finish!:()=>void;mocks.act.mockImplementation(()=>new Promise<void>(resolve=>{finish=resolve;}));
 openStory();fireEvent.click(screen.getByRole('button',{name:'Try creating chapter again'}));
 expect(screen.getByRole('button',{name:'Restarting chapter…'})).toBeDisabled();
 fireEvent.click(screen.getByRole('button',{name:'Restarting chapter…'}));expect(mocks.act).toHaveBeenCalledTimes(1);
 expect(mocks.act).toHaveBeenCalledWith({action:'retry',payload:{id:'opening'}});
 finish();expect(await screen.findByRole('status')).toHaveTextContent('Your chapter is back in line');
});
it('reports rejected or unconfirmed retries without pretending they started',async()=>{
 failed();mocks.act.mockRejectedValue(new Error('not confirmed'));openStory();
 fireEvent.click(screen.getByRole('button',{name:'Try creating chapter again'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('We couldn’t confirm');
 expect(screen.queryByText(/Your chapter is back in line/)).not.toBeInTheDocument();
 await waitFor(()=>expect(screen.getByRole('button',{name:'Try creating chapter again'})).toBeEnabled());
});
it('does not offer a no-op retry when stories are disabled',()=>{
 failed();mocks.data!.preferences.enabled=false;openStory();
 expect(screen.getByText('Your stories are turned off')).toBeInTheDocument();
 expect(screen.getByRole('button',{name:'Story settings'})).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Try creating chapter again'})).not.toBeInTheDocument();
});
it.each(['queued','writing','illustrating'] as const)('shows %s as preparation, not failure',status=>{
 failed();mocks.data!.episodes[0].status=status;openStory();
 expect(screen.getByText(/Your chapter will appear here when it’s ready/)).toBeInTheDocument();
 expect(screen.queryByRole('button',{name:/try|retry/i})).not.toBeInTheDocument();
});
it('does not describe a loading failure as an empty new account',()=>{
 mocks.isError=true;openStory();expect(screen.getByRole('alert')).toHaveTextContent('Your books could not load');
 expect(screen.queryByText('Your next chapter')).not.toBeInTheDocument();
});

it('separates an old failed chapter from the upcoming schedule and retries the selected old book',async()=>{
 mocks.data!.preferences.close_time='21:15:00';
 mocks.data!.episodes=[{id:'latest',kind:'daily',status:'ready',title:'The lantern',window_end:'2026-11-02T05:15:00Z',pages:[],facts:[]} as unknown as Episode,{id:'old',kind:'daily',status:'error',window_end:'2026-10-30T04:15:00Z',pages:[]} as Episode];
 mocks.act.mockResolvedValue({});openStory();
 expect(screen.getByText('Your next chapter')).toBeVisible();
 expect(screen.getByText(/Create one Episode per day/)).toBeVisible();
 const summary=screen.getByText('Earlier chapters · 1 unfinished');
 expect(summary.closest('details')).not.toHaveAttribute('open');
 fireEvent.click(summary);
 const earlier=within(summary.closest('details')!);
 expect(earlier.getByText(/Oct 29, 2026|Oct 30, 2026/)).toBeVisible();
 fireEvent.click(earlier.getByRole('button',{name:'Try creating chapter again'}));
 await waitFor(()=>expect(mocks.act).toHaveBeenCalledWith({action:'retry',payload:{id:'old'}}));
});

it('opens the last readable chapter directly without restarting the failed chapter',()=>{
 failed();
 mocks.data!.episodes[0].window_end='2026-11-03T12:00:00Z';
 mocks.data!.episodes.push({id:'ready',status:'ready',kind:'daily',title:'The bridge',window_end:'2026-11-02T12:00:00Z',pages:[{}],facts:[]} as Episode);
 openStory();
 fireEvent.click(screen.getByRole('button',{name:'Read last available chapter'}));
 expect(screen.getByText('Reading The bridge')).toBeVisible();
 expect(mocks.act).not.toHaveBeenCalled();
});
it('does not offer a reading shortcut with no published pages',()=>{
 failed();openStory();
 expect(screen.queryByRole('button',{name:'Read last available chapter'})).toBeNull();
});

it('lets the reader request a quiet-day chapter once while pending',async()=>{
 mocks.data!.episodes=[{id:'p',kind:'prologue',status:'ready',title:'First',pages:[],facts:[],window_end:'2026-11-01T00:00:00Z'} as unknown as Episode];
 let finish!:(value:unknown)=>void;mocks.act.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
 openStory();fireEvent.click(screen.getByRole('button',{name:'Create my next Episode'}));
 expect(screen.getByRole('button',{name:'Creating…'})).toBeDisabled();
 expect(mocks.act).toHaveBeenCalledExactlyOnceWith({action:'continue'});
 finish({id:'daily',status:'queued'});
 expect(await screen.findByRole('status')).toHaveTextContent('Your next chapter is in line.');
});
it('keeps a paused draft readable as a status without offering another paid retry',()=>{
 failed();mocks.data!.episodes[0].error_code='paid_correction_paused';openStory();
 expect(screen.getByText('This chapter needs attention')).toBeVisible();
 expect(screen.queryByRole('button',{name:'Try creating chapter again'})).toBeNull();
});

it.each(['generation_budget_hold','provider_quota_unavailable','paid_correction_paused','access_required'])('does not offer Continue story around a %s hold',error_code=>{
 failed();mocks.data!.episodes[0].error_code=error_code;openStory();
 expect(screen.queryByRole('button',{name:'Create my next Episode'})).toBeNull();
 expect(screen.queryByRole('button',{name:'Try creating chapter again'})).toBeNull();
});
it('offers settings for account access holds',()=>{
 failed();mocks.data!.episodes[0].error_code='access_required';openStory();
 expect(screen.getByRole('button',{name:'Story settings'})).toBeVisible();
});
it('offers the last published chapter while generation is on hold',()=>{
 failed();mocks.data!.episodes[0].window_end='2026-11-06T00:00:00Z';mocks.data!.episodes[0].error_code='generation_budget_hold';
 mocks.data!.episodes.push({id:'ready',status:'ready',kind:'daily',title:'The bridge',window_end:'2026-11-02T12:00:00Z',pages:[{}],facts:[]} as Episode);
 openStory();fireEvent.click(screen.getByRole('button',{name:'Read last available chapter'}));
 expect(screen.getByText('Reading The bridge')).toBeVisible();expect(mocks.act).not.toHaveBeenCalled();
});
