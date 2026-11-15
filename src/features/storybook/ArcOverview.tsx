import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Leaf, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { localDateKey, seasonForDate, seasonalArcTitle, SEASONAL_ARC_NAMES, type Episode } from '@/shared/seasonalEpisodes';
import { useArcName } from './useArcName';
import { useArcArtwork } from './useArcArtwork';
import { useStorybook } from './useStorybook';
import { EpisodeReader, launchTomorrow } from './EpisodeReader';
import { EpisodeSettings } from './EpisodeSettings';
import { StoryMotion } from './StoryMotion';
import { ArcSetup } from './ArcSetup';
import { canContinueStory, storybookStatus } from './storybookStatus';

export function ArcOverview() {
  const story = useStorybook(), navigate = useNavigate();
  const [selected, setSelected] = useState<Episode | null>(null), [settings, setSettings] = useState(false);
  const [setup, setSetup] = useState(false);
  const preferences = story.data?.preferences;
  const timezone = preferences?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone;
  const date = localDateKey(new Date(), timezone), season = seasonForDate(date, preferences?.hemisphere);
  const arc = story.data?.arcs.find(a => a.season_key === season.key);
  const engaged = !!story.data?.episodes.some(e => e.arc_id === arc?.id && e.reader_requested_at);
  const arcArt = useArcArtwork(arc, engaged && preferences?.enabled === true && preferences.ai_consent);
  const arcName = useArcName(arc, engaged && preferences?.enabled === true && preferences.ai_consent);
  const latest = story.data?.episodes.find(e => e.status === 'ready' && !e.superseded_by);
  const status = preferences ? storybookStatus(preferences, story.data?.episodes || []) : null;
  const [requestError, setRequestError] = useState('');
  const requestInFlight = useRef(false);
  const canCreate = !story.isError && preferences && canContinueStory(preferences, story.data?.episodes || []);
  async function requestEpisode() {
    if (!canCreate || requestInFlight.current) return;
    requestInFlight.current = true;
    setRequestError('');
    try {
      const requested = await story.act({action:'continue'});
      if (!requested?.id) throw new Error('Missing Episode');
      if (requested.status === 'ready') {
        const existing = story.data?.episodes.find(book => book.id === requested.id && book.status === 'ready');
        if (existing) setSelected(existing);
        else navigate('/companion?episode=' + encodeURIComponent(requested.id));
      }
    } catch {
      setRequestError('Couldn’t confirm your request. Open Storybook to check its status.');
    } finally {
      requestInFlight.current = false;
    }
  }
  return <div className="mb-5 space-y-4">
    <StoryMotion kind="shelf" motionKey={season.key}><section className="relative isolate overflow-hidden rounded-[28px] border border-amber-100/20 bg-gradient-to-br from-indigo-950/80 to-violet-950/70 p-5 text-amber-50 shadow-xl" aria-label="Current seasonal arc">
      {arcArt.imageUrl && <img src={arcArt.imageUrl} alt="" aria-hidden="true" className="absolute inset-0 -z-20 h-full w-full object-cover object-center" />}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/45 via-slate-950/35 to-slate-950/95" />
      <div className="flex items-center justify-between gap-3"><p className="flex items-center gap-2 text-xs uppercase tracking-[.15em]"><Leaf className="h-4 w-4" />{season.label}</p><Button variant="ghost" size="icon" aria-label="Episode settings" onClick={() => setSettings(true)}><SlidersHorizontal className="h-4 w-4" /></Button></div>
      <div className="flex h-24 items-start pt-2">{arcArt.isLoading ? <span role="status" className="rounded-full bg-slate-950/60 px-3 py-1 text-xs text-amber-50/80">Painting your seasonal cover…</span> : arcArt.isError ? <Button size="sm" variant="ghost" className="bg-slate-950/60 text-xs" onClick={() => void arcArt.retry()}>Retry seasonal artwork</Button> : null}</div>
      <h2 className="mt-1 font-serif text-2xl drop-shadow">{arc ? seasonalArcTitle(arc) : SEASONAL_ARC_NAMES[season.season]}</h2>
      {!arc?.journey_title && arcName.isFetching && <p role="status" className="mt-2 text-xs text-amber-100/80">Finding your story’s name…</p>}
      {!arc?.journey_title && arcName.isError && <Button variant="ghost" size="sm" onClick={() => void arcName.refetch()}>Retry personal arc name</Button>}
      <p className="mt-2 text-sm text-amber-50/75">{story.isLoading ? 'Loading your story…' : story.isError ? 'Your story status is unavailable right now.' : status ? `${status.title}. ${status.action === 'retry' ? 'Open Storybook for details.' : status.description}` : 'Your everyday progress becomes a continuing picture story.'}</p>
      <div className="mt-4 flex flex-wrap gap-2">{canCreate && <Button disabled={story.isSaving} onClick={()=>void requestEpisode()}>Create my next Episode</Button>}{latest ? <Button variant="outline" className="story-glass-action" onClick={() => setSelected(latest)}><BookOpen className="mr-2 h-4 w-4" />{latest.finished_at ? 'Read latest Episode' : 'Read your Episode'}</Button> : <Button variant="outline" className="story-glass-action" onClick={() => preferences?.enabled ? navigate('/companion?tab=stories') : setSettings(true)}>{preferences?.enabled ? 'Open Storybook' : 'Begin your story'}</Button>}<Button variant="ghost" onClick={() => launchTomorrow(navigate, timezone)}>Plan tomorrow</Button></div>
      {requestError && <p role="alert">{requestError}</p>}
      {!!arc?.summary && <details className="mt-3 text-sm text-amber-50/70"><summary className="cursor-pointer py-2">The story so far</summary><p className="pb-2 leading-relaxed">{arc.summary}</p></details>}
      {arc && <Button variant="ghost" size="sm" className="mt-2 px-0 text-amber-100/80" onClick={() => setSetup(true)}>{arc.setup_completed ? 'Edit this arc' : 'Shape this arc'}</Button>}
    </section></StoryMotion>
    {story.isError && <p role="alert" className="text-sm">Your story could not load. <Button variant="link" onClick={() => void story.refetch()}>Retry</Button></p>}
    {selected && <EpisodeReader key={selected.id} episode={selected} history={story.data?.episodes} settingId={story.data?.arcs.find(item => item.id === selected.arc_id)?.story_setting} storyStatus={story.isError ? null : status} onOpenChapter={setSelected} startOpen={selected.position > 0 || !!selected.finished_at} timezone={timezone} onClose={() => setSelected(null)} onUpdated={() => { void story.refetch(); }} />}
    <Dialog open={setup} onOpenChange={setSetup}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogTitle>Shape this arc</DialogTitle><DialogDescription className="sr-only">Choose a setting, an intention, and a name for this season.</DialogDescription>{setup && arc && <ArcSetup key={arc.id} arc={arc} onDone={() => setSetup(false)} />}</DialogContent></Dialog>
    <Dialog open={settings} onOpenChange={setSettings}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogTitle className="sr-only">Episode settings</DialogTitle><DialogDescription className="sr-only">Choose when your stories begin and end.</DialogDescription>{settings && <EpisodeSettings />}</DialogContent></Dialog>
  </div>;
}
