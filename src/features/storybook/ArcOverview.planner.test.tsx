vi.mock('@/features/quests/components/QuestComposerButton',()=>({QuestComposerButton:()=> <button>Add quest</button>}));
vi.mock('@/features/quest-planner/PlannerPersonalizationPrompt',()=>({PlannerPersonalizationPrompt:()=>null}));
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ArcOverview } from './ArcOverview';
import { JourneysCompanionPlannerModal } from '@/components/journeys/JourneysCompanionPlannerModal';
import { DEFAULT_EPISODE_PREFERENCES } from '@/shared/seasonalEpisodes';
const mocks = vi.hoisted(() => ({ settings: null as any, calendarError: false, availability: vi.fn(), invoke: vi.fn() }));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user' } }) }));
vi.mock('@/hooks/useCalendarIntegrations', () => ({ useCalendarIntegrations: () => ({ settings: mocks.settings, connections: [], isLoading: false, hasLoadError: mocks.calendarError, reloadScheduleSources: async () => ({ connections: [], calendarsLoading: false }) }) }));
vi.mock('@/hooks/useTasksQuery', () => ({ useTasksQuery: () => ({ tasks: [] }) }));
vi.mock('@/hooks/useEpics', () => ({ useEpics: () => ({ activeEpics: [] }) }));
vi.mock('@/hooks/useTaskMutations', () => ({ useTaskMutations: () => ({ addTask: vi.fn(), updateTask: vi.fn() }) }));
vi.mock('@/hooks/useQuestScheduleGuard', () => ({ useQuestScheduleGuard: () => ({ checkSchedule: vi.fn(), conflictDialog: null }) }));
vi.mock('@/features/schedule/useCommitmentSchedule', () => ({ useCommitmentSchedule: () => ({ data: { timezone: 'America/Los_Angeles', blocks: [] }, isLoading: false, isError: false }) }));
vi.mock('@/features/schedule/CommitmentScheduleDialog', () => ({ CommitmentScheduleDialog: () => null }));
vi.mock('@/services/questScheduleAvailability', () => ({ loadQuestScheduleAvailability: mocks.availability }));
vi.mock('./useStorybook', () => ({ useStorybook: () => ({ user: { id: 'user' }, data: { preferences: { ...DEFAULT_EPISODE_PREFERENCES, enabled: true, timezone: 'America/Los_Angeles' }, arcs: [], episodes: [], characters: [] } }) }));
vi.mock('./useArcArtwork', () => ({ useArcArtwork: () => ({}) }));
vi.mock('./EpisodeSettings', () => ({ EpisodeSettings: () => null }));
vi.mock('./EpisodeTutorial', () => ({ EpisodeTutorial: () => null }));
vi.mock('./StoryMotion', () => ({ StoryMotion: ({ children }: any) => children, StoryBookCover: () => null }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { functions: { invoke: mocks.invoke }, from: () => { const q: any = { select: () => q, eq: () => q, gte: async () => ({ data: [], error: null }) }; return q; } } }));
function StorybookRoute() { const location=useLocation(); return <p>Companion destination: {location.search}</p>; }
function PlannerRoute() { const location = useLocation(); return <JourneysCompanionPlannerModal open onOpenChange={() => {}} presentation="dialog" launchIntent={location.state?.companionPlannerLaunchIntent}/>; }
function openArcs() {
 const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
 return render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/arcs']}><Routes><Route path="/arcs" element={<ArcOverview/>}/><Route path="/journeys" element={<PlannerRoute/>}/><Route path="/companion" element={<StorybookRoute/>}/></Routes></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); mocks.settings = null; mocks.calendarError = false; mocks.availability.mockResolvedValue({ tasks: [], events: [], commitments: [], incomplete: false }); mocks.invoke.mockResolvedValue({ data: { phase: 'commitments', reply: 'Is anything already booked tomorrow?', choices: [], quests: [], engagements: [] } }); });
describe('Journey story and planner navigation', () => {
 it('opens the Storybook tab directly when the first Episode is not ready',()=>{openArcs();fireEvent.click(screen.getByRole('button',{name:'Open Storybook'}));expect(screen.getByText('Companion destination: ?tab=stories')).toBeInTheDocument();});
 it.each([null, undefined])('checks the schedule and opens Planner with settings %s', async settings => {
  mocks.settings = settings; openArcs();
  expect(mocks.availability).not.toHaveBeenCalled();
  expect(screen.queryByText('One next step')).not.toBeInTheDocument();
  expect(screen.queryByText(/quick tour/)).not.toBeInTheDocument();
  expect(screen.queryByText(/Your schedule could not be fully checked/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Plan tomorrow' }));
  await screen.findByText('Is anything already booked tomorrow?');
  expect(mocks.invoke).toHaveBeenCalledWith('cosmiq-quest-planner', expect.any(Object));
 });
 it('keeps schedule checking inside Planner rather than the seasonal hero', async () => {
  mocks.availability.mockResolvedValue({ tasks: [], events: [], commitments: [], incomplete: true }); openArcs();
  expect(mocks.availability).not.toHaveBeenCalled();
  expect(screen.queryByText(/Your schedule could not be fully checked/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Plan tomorrow' }));
  await screen.findByText(/Some booked time could not be checked/);
 });
});
