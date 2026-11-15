import {markCampaignIdeaCreated} from './campaignIdeaHistory';
import {act,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {beforeEach,describe,it,expect,vi} from 'vitest';
import {CampaignIdeas} from './CampaignIdeas';
const m=vi.hoisted(()=>({invoke:vi.fn(),generate:vi.fn(),preferences:{learning_enabled:true}}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:m.invoke}}}));
vi.mock('@/features/quest-planner/usePlannerPreferences',()=>({usePlannerPreferences:()=>({preferences:m.preferences})}));
vi.mock('@/hooks/useJourneySchedule',()=>({useJourneySchedule:()=>({generateSchedule:m.generate,isLoading:false})}));
const idea={key:'cosmiq',title:'Shape Cosmiq',goal:'Improve Cosmiq',question:'What would help most?',choices:['Polish the app','Plan a feature'],evidence:[{id:'a',kind:'check-in',text:'Work on Cosmiq',date:'2026-10-28'}]};
const schedule={rituals:[{id:'r',title:'Focused improvement',frequency:'3x_week',difficulty:'easy'}],milestones:[{id:'m',title:'Choose one improvement'}],phases:[]};
function setup(userId='u',existingTitles:string[]=[]){const onDraft=vi.fn();const client=new QueryClient({defaultOptions:{queries:{retry:false}}});const view=render(<QueryClientProvider client={client}><CampaignIdeas userId={userId} existingTitles={existingTitles} onDraft={onDraft}/></QueryClientProvider>);return {onDraft,client,rerender:()=>view.rerender(<QueryClientProvider client={client}><CampaignIdeas userId={userId} existingTitles={existingTitles} onDraft={onDraft}/></QueryClientProvider>)};}
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();m.preferences={learning_enabled:true};m.invoke.mockResolvedValue({data:{ideas:[idea]},error:null});m.generate.mockResolvedValue(schedule);});
describe('campaign invitation',()=>{
 it('asks a relevant question and opens an editable timeline, never creates a campaign',async()=>{const {onDraft}=setup();fireEvent.click(await screen.findByText('Explore this idea'));expect(screen.getByText('What would help most?')).toBeInTheDocument();expect(screen.getByText('Draft my campaign')).toBeDisabled();fireEvent.click(screen.getByText('Polish the app'));fireEvent.click(screen.getByText('Draft my campaign'));await waitFor(()=>expect(onDraft).toHaveBeenCalledOnce());expect(onDraft.mock.calls[0][0]).toMatchObject({step:'timeline',starterPlan:true,privateCampaign:true,goalInput:'Improve Cosmiq',epicWhy:'',localClarificationAnswers:{direction:'Polish the app'},schedule});expect(m.invoke).toHaveBeenCalledTimes(1);});
 it('accepts a custom direction and retains it when drafting fails',async()=>{m.generate.mockResolvedValue(null);setup();fireEvent.click(await screen.findByText('Explore this idea'));fireEvent.change(screen.getByRole('textbox'),{target:{value:'Improve accessibility first'}});fireEvent.click(screen.getByText('Draft my campaign'));expect(await screen.findByRole('alert')).toHaveTextContent('retry');expect(screen.getByRole('textbox')).toHaveValue('Improve accessibility first');expect(m.generate.mock.calls[0][0].clarificationAnswers.direction).toBe('Improve accessibility first');});
 it('dismisses without saving anything',async()=>{const {onDraft}=setup();fireEvent.click(await screen.findByLabelText('Not now: Shape Cosmiq'));expect(screen.queryByText('Shape Cosmiq')).not.toBeInTheDocument();expect(m.generate).not.toHaveBeenCalled();expect(onDraft).not.toHaveBeenCalled();});
 it('does not show an existing campaign again',async()=>{setup('u',['Shape Cosmiq']);await waitFor(()=>expect(m.invoke).toHaveBeenCalled());expect(screen.queryByText('Explore this idea')).not.toBeInTheDocument();});
 it('shows retry after context failure without an invented fallback',async()=>{m.invoke.mockResolvedValue({data:null,error:new Error('offline')});setup();expect(await screen.findByText('Retry ideas')).toBeInTheDocument();expect(screen.queryByText('Shape Cosmiq')).not.toBeInTheDocument();});
});

it('discards a pending behavioral draft when the user turns learning off',async()=>{
 let resolve!:(value:unknown)=>void;m.generate.mockImplementation(()=>new Promise(done=>{resolve=done;}));
 const view=setup();fireEvent.click(await screen.findByText('Explore this idea'));fireEvent.click(screen.getByText('Polish the app'));fireEvent.click(screen.getByText('Draft my campaign'));
 m.preferences={learning_enabled:false};view.rerender();
 await act(async()=>{resolve(schedule);});expect(view.onDraft).not.toHaveBeenCalled();
});
it('does not let an empty legacy campaign title hide all suggestions',async()=>{setup('u',['  ']);expect(await screen.findByText('Explore this idea')).toBeInTheDocument();});

it('clears the open suggestion after it becomes an existing campaign while other suggestions remain',async()=>{
 m.invoke.mockResolvedValue({data:{ideas:[idea,{...idea,key:'cook',title:'Learn to cook',goal:'Cook more'}]},error:null});
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}}),onDraft=vi.fn();
 const view=render(<QueryClientProvider client={client}><CampaignIdeas userId="u" existingTitles={[]} onDraft={onDraft}/></QueryClientProvider>);
 fireEvent.click((await screen.findAllByText('Explore this idea'))[0]);fireEvent.click(screen.getByText('Polish the app'));
 view.rerender(<QueryClientProvider client={client}><CampaignIdeas userId="u" existingTitles={['Shape Cosmiq']} onDraft={onDraft}/></QueryClientProvider>);
 expect(screen.queryByText('What would help most?')).not.toBeInTheDocument();expect(screen.queryByText('Draft my campaign')).not.toBeInTheDocument();expect(screen.getByText('Learn to cook')).toBeInTheDocument();
});
it('carries the original idea through a draft and hides it after successful creation even if renamed',async()=>{
 const {onDraft}=setup();fireEvent.click(await screen.findByText('Explore this idea'));fireEvent.click(screen.getByText('Polish the app'));fireEvent.click(screen.getByText('Draft my campaign'));
 await waitFor(()=>expect(onDraft).toHaveBeenCalledOnce());expect(onDraft.mock.calls[0][0].sourceIdeaKey).toBe('cosmiq');
 // Drafting alone must not consume the suggestion.
 expect(localStorage.getItem('cosmiq:campaign-ideas:v1:u:created')).toBeNull();
});
it('persists completed ideas per account and tolerates blocked storage',async()=>{
 markCampaignIdeaCreated('u','cosmiq');setup('u',['A renamed campaign']);await waitFor(()=>expect(m.invoke).toHaveBeenCalled());
 expect(screen.queryByText('Explore this idea')).not.toBeInTheDocument();
 const spy=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('blocked');});
 expect(()=>markCampaignIdeaCreated('other','cook')).not.toThrow();spy.mockRestore();
});
it('immediately hides a renamed idea after the success signal before the campaign query refreshes',async()=>{
 const client=new QueryClient({defaultOptions:{queries:{retry:false}}}),onDraft=vi.fn();
 const view=render(<QueryClientProvider client={client}><CampaignIdeas userId="u" existingTitles={[]} onDraft={onDraft}/></QueryClientProvider>);
 fireEvent.click(await screen.findByText('Explore this idea'));
 view.rerender(<QueryClientProvider client={client}><CampaignIdeas userId="u" existingTitles={[]} onDraft={onDraft} createdIdeaKey="cosmiq"/></QueryClientProvider>);
 expect(screen.queryByRole('region',{name:'Suggested campaigns'})).not.toBeInTheDocument();
});
