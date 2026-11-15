import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_EPISODE_PREFERENCES } from '@/shared/seasonalEpisodes';
import { EpisodeSettings } from './EpisodeSettings';
const mocks = vi.hoisted(() => ({ act: vi.fn().mockResolvedValue({}), data: null as any }));
vi.mock('./useStorybook', () => ({ useStorybook: () => ({ data: mocks.data, act: mocks.act, isSaving: false }) }));
vi.mock('./StoryCharacterSetup', () => ({ StoryCharacterSetup: () => null }));
describe('Episode settings and avatar selection', () => {
 it('does not overwrite a newly saved avatar when an older settings draft is saved', async () => {
  mocks.data = { preferences: { ...DEFAULT_EPISODE_PREFERENCES } };
  const view = render(<EpisodeSettings />);
  fireEvent.change(screen.getByLabelText('Story timezone'), { target: { value: 'America/Chicago' } });
  mocks.data = { preferences: { ...DEFAULT_EPISODE_PREFERENCES, character_mode: 'avatar' } };
  view.rerender(<EpisodeSettings />);
  fireEvent.click(screen.getByRole('button', { name: 'Save Episode settings' }));
  await waitFor(() => expect(mocks.act).toHaveBeenCalled());
  expect(mocks.act.mock.calls[0][0].payload).toEqual({ timezone: 'America/Chicago' });
 });
});

it('holds the first book until the party is explicitly chosen',async()=>{
 mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,enabled:false,ai_consent:true,character_setup_complete:false}};
 render(<EpisodeSettings/>);fireEvent.click(screen.getByLabelText('Let me create Episodes from my activity'));fireEvent.click(screen.getByRole('button',{name:'Save Episode settings'}));
 expect(await screen.findByText('Choose your story character or continue with your companion only before starting your first book.')).toBeInTheDocument();expect(mocks.act).not.toHaveBeenCalled();
});

it('can skip Episode setup without enabling generation or consent',()=>{mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,enabled:false,ai_consent:false}};const done=vi.fn();render(<EpisodeSettings setup onDone={done}/>);fireEvent.click(screen.getByRole('button',{name:'Set up Episodes later'}));expect(done).toHaveBeenCalledOnce();expect(mocks.act).not.toHaveBeenCalled();});
it('saves schedule choices before advancing onboarding',async()=>{mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,enabled:false,ai_consent:false}};const done=vi.fn();render(<EpisodeSettings setup onDone={done}/>);fireEvent.change(screen.getByLabelText('Story timezone'),{target:{value:'America/Denver'}});fireEvent.click(screen.getByRole('button',{name:'Save and continue'}));await waitFor(()=>expect(done).toHaveBeenCalledOnce());expect(mocks.act.mock.calls[0][0].payload).toMatchObject({timezone:'America/Denver'});expect(mocks.act.mock.calls[0][0].payload.ai_consent).toBeUndefined();});

it('keeps occasion controls hidden while preserving saved dates and shared milestone opt-in',async()=>{
 mocks.act.mockClear();
 const occasions=[{id:'birthday',label:'My birthday',date:'2027-06-12',annual:true,kind:'birthday'}];
 mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,ai_consent:true,shared_milestones:false,special_occasions:occasions}};
 render(<EpisodeSettings/>);
 expect(screen.queryByText(/Special occasions/)).not.toBeInTheDocument();
 expect(screen.queryByRole('button',{name:'Add special occasion'})).not.toBeInTheDocument();
 const shared=screen.getByLabelText(/Allow OpenAI to celebrate completed shared milestones/);
 expect(shared).not.toBeChecked();
 fireEvent.click(shared);fireEvent.click(screen.getByRole('button',{name:'Save Episode settings'}));
 await waitFor(()=>expect(mocks.act).toHaveBeenCalledOnce());
 expect(mocks.act.mock.calls[0][0].payload).toEqual({shared_milestones:true});
 expect(mocks.data.preferences.special_occasions).toEqual(occasions);
});

for (const style of ['soft_gentle','epic_adventure','emotional_heartfelt','dark_intense','whimsical_playful','romantic_fantasy']) {
 it(`saves the exact Episode style ${style} without overwriting other preferences`,async()=>{
  mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES}};
  render(<EpisodeSettings/>);
  fireEvent.change(screen.getByLabelText('Story style'),{target:{value:style}});
  fireEvent.click(screen.getByRole('button',{name:'Save Episode settings'}));
  await waitFor(()=>expect(mocks.act).toHaveBeenCalledOnce());
  expect(mocks.act.mock.calls[0][0].payload).toEqual({story_style:style});
 });
}

 it('starts the three optional Episode settings on without granting AI permission',()=>{
  mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES}};
  render(<EpisodeSettings/>);
  expect(screen.getByLabelText(/Allow OpenAI to celebrate completed shared milestones/)).toBeChecked();
  expect(screen.getByLabelText(/Show optional suggested quests/)).toBeChecked();
  expect(screen.getByLabelText(/Notify me when my Episode is ready/)).toBeChecked();
  expect(screen.getByLabelText(/Allow OpenAI to turn my completed quest titles/)).not.toBeChecked();
  expect(mocks.act).not.toHaveBeenCalled();
 });
 it('preserves saved off choices for all three optional Episode settings',()=>{
  mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,shared_milestones:false,suggestions:false,notifications:false}};
  render(<EpisodeSettings/>);
  expect(screen.getByLabelText(/Allow OpenAI to celebrate completed shared milestones/)).not.toBeChecked();
  expect(screen.getByLabelText(/Show optional suggested quests/)).not.toBeChecked();
  expect(screen.getByLabelText(/Notify me when my Episode is ready/)).not.toBeChecked();
  expect(mocks.act).not.toHaveBeenCalled();
 });

it('can change romance to friendship without resetting the story style or schedule',async()=>{
 mocks.act.mockClear();mocks.data={preferences:{...DEFAULT_EPISODE_PREFERENCES,relationship_preference:'romance',story_style:'romantic_fantasy'}};
 render(<EpisodeSettings/>);
 fireEvent.change(screen.getByLabelText('Relationships in my story'),{target:{value:'friendship'}});
 fireEvent.click(screen.getByRole('button',{name:'Save Episode settings'}));
 await waitFor(()=>expect(mocks.act).toHaveBeenCalledOnce());
 expect(mocks.act.mock.calls[0][0].payload).toEqual({relationship_preference:'friendship'});
});
