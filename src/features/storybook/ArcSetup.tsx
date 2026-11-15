import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { ARC_SETTINGS, type SeasonalArc } from '@/shared/seasonalEpisodes';
import { generateArcName } from './useArcName';
import { useStorybook } from './useStorybook';

export function ArcSetup({ arc, onDone }: { arc: SeasonalArc; onDone: () => void }) {
  const story = useStorybook();
  const [title, setTitle] = useState(arc.journey_title || '');
  const [setting, setSetting] = useState(arc.story_setting || 'starlit_trail');
  const [intention, setIntention] = useState(arc.story_intention || '');
  const [error, setError] = useState('');
  const [origin,setOrigin] = useState<'custom'|'generated'>(arc.title_origin || 'custom');
  const [generating,setGenerating] = useState(false);
  const consent = story.data?.preferences.ai_consent === true;
  const busy = generating || story.isSaving;
  function changeContext(change: () => void) {
    change();
    // A generated draft belongs to the choices it was created from. Custom names stay put.
    if (origin === 'generated') setTitle('');
  }
  async function generate() {
    setError(''); setGenerating(true);
    try {
      const result = await generateArcName(arc.id,{setting,intention:intention.trim()});
      if (!result.title) throw new Error('No name returned');
      setTitle(result.title); setOrigin('generated');
      return result.title;
    } catch { setError('Your arc name could not be created. Try again or type your own.'); return null; }
    finally { setGenerating(false); }
  }
  async function save() {
    setError('');
    const name = title.trim() || (consent ? await generate() : null);
    if (!name) return;
    try {
      await story.act({ action: 'arc_setup', payload: { arc_id: arc.id, title: name, title_origin: title.trim() ? origin : 'generated', setting, intention: intention.trim() } });
      onDone();
    } catch { setError('Your arc could not be saved. Please try again.'); }
  }
  return <section className="space-y-5" aria-label="Shape your seasonal arc">
    <p className="text-sm text-muted-foreground">A few choices to make this season yours. Your setting, intention, campaigns, interests, and quests inspire a name that belongs to your story.</p>
    <fieldset disabled={busy} className="space-y-2"><legend className="mb-2 font-medium">Where does your adventure begin?</legend>
      {ARC_SETTINGS.map(option => <label key={option.id} className={`flex cursor-pointer gap-3 rounded-2xl border p-3 ${setting === option.id ? 'border-amber-200/60 bg-amber-100/10' : 'border-white/15'}`}>
        <input type="radio" name="arc-setting" value={option.id} checked={setting === option.id} onChange={() => changeContext(() => setSetting(option.id))} />
        <span><span className="block font-medium">{option.label}</span><span className="text-sm text-muted-foreground">{option.description}</span></span>
      </label>)}
    </fieldset>
    <label className="block space-y-2"><span className="font-medium">What would you like this season to mean?</span>
      <textarea disabled={busy} value={intention} onChange={e => changeContext(() => setIntention(e.target.value))} maxLength={400} placeholder="Optional — finding balance, building courage, making time for creativity…" className="min-h-24 w-full rounded-xl border bg-background p-3 text-base" />
    </label>
    <label className="block space-y-2"><span className="font-medium">Your arc’s name</span><input disabled={busy} placeholder="Name your adventure" value={title} onChange={e => { setTitle(e.target.value); setOrigin('custom'); }} maxLength={140} className="w-full rounded-xl border bg-background p-3 text-base" /></label>
    {consent ? <Button variant="outline" disabled={busy} onClick={() => void generate()}>{generating ? 'Finding your story’s name…' : 'Generate a name'}</Button> : <p className="text-xs text-muted-foreground">Type your own name, or enable stories in Episode settings to generate one.</p>}
    <p className="text-xs text-muted-foreground">Your name stays with this season until you choose to change it.</p>
    <p className="text-xs text-muted-foreground">These choices guide future chapters when Episodes are enabled. Existing books and cover art stay as they are. Your goals and schedule keep their own pace.</p>
    {error && <p role="alert" className="text-sm">{error}</p>}
    <div className="flex gap-2"><Button disabled={busy || (!title.trim() && !consent)} onClick={() => void save()}>{story.isSaving ? 'Saving…' : 'Save my arc'}</Button><Button disabled={busy} variant="ghost" onClick={onDone}>Not now</Button></div>
  </section>;
}
