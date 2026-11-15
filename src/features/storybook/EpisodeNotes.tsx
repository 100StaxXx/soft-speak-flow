import { ARC_SETTINGS, type Episode } from '@/shared/seasonalEpisodes';

export function EpisodeNotes({ section, episode, page, history, settingId }: {
  section: 'setting' | 'characters'; episode: Episode; page: number; history: Episode[]; settingId?: string;
}) {
  const earlier = history.filter(book => book.arc_id === episode.arc_id && book.status === 'ready' &&
    !book.superseded_by && book.id !== episode.id && book.window_end < episode.window_end && book.finished_at)
    .sort((a,b) => a.window_end.localeCompare(b.window_end));
  const readPages = episode.pages.slice(0, page + 1);
  const complete = !!episode.finished_at || page === episode.pages.length - 1;
  if (section === 'setting') {
    const setting = ARC_SETTINGS.find(option => option.id === settingId);
    const chapter = complete && episode.script?.story_state ? episode : [...earlier].reverse().find(book => book.script?.story_state);
    const state = chapter?.script?.story_state;
    return <section className="episode-reader__notes">
      {setting && <><h2>{setting.label}</h2><p>{setting.description}</p></>}
      {state?.location && <><h3>{chapter === episode ? 'Where this chapter ends' : 'Where you last left off'}</h3><p>{state.location}</p></>}
      {!!state?.established_objects?.length && <><h3>Things to remember</h3><dl>{state.established_objects.map((item,i) =>
        <div key={i}><dt>{item.name}</dt><dd>{item.detail}</dd></div>)}</dl></>}
      {!state && !setting && <><h2>The opening scene</h2><blockquote>{readPages[0]?.text}</blockquote></>}
    </section>;
  }

  const cast = new Map<string,{name:string; description:string; passage:string; source:string}>();
  for (const chapter of [...earlier, episode]) {
    const pages = chapter === episode ? readPages : chapter.pages;
    const residents = Array.isArray(chapter.arc_cast) ? chapter.arc_cast : [];
    const people = [...residents];
    if (chapter.companion_name) people.push({name:chapter.companion_name, form:'Your companion', visual:''});
    for (const person of people) {
      if (typeof person?.name !== 'string' || !person.name.trim()) continue;
      const key = person.name.trim().toLowerCase();
      const pattern = new RegExp('(?:^|[^\\p{L}\\p{N}])' + key.replace(/[.*+?^${}()|[\]\\]/g,'\\$&') + '(?![\\p{L}\\p{N}])','iu');
      const passage = pages.flatMap(p => p.text.match(/[^.!?]+[.!?]+[”’"]*|[^.!?]+$/g) || []).find(line => pattern.test(line));
      if (!passage) continue;
      cast.set(key,{name:person.name,description:[person.form,person.visual].filter(value => typeof value === 'string' && value.trim()).join(' · '),passage:passage.trim(),source:chapter.title});
    }
  }
  return <section className="episode-reader__notes">
    {cast.size === 0 ? <p>No character notes have been recorded for these pages yet.</p> :
      [...cast.values()].map(person => <article key={person.name}><h2>{person.name}</h2>
        {person.description && <p>{person.description}</p>}
        <blockquote>{person.passage}<cite>{person.source}</cite></blockquote></article>)}
  </section>;
}
