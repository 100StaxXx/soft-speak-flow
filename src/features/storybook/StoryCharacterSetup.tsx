import { useState, useRef, useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { prepareStoryPhoto } from './storyPhoto';
import { StoryCharacterMirror } from './StoryCharacterMirror';
import { Camera, ImagePlus, CheckCircle2, ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useStorybook, useStoryImage, STORY_BUCKET } from './useStorybook';
import { StoryMotion } from './StoryMotion';
import { useAccessStatus } from '@/hooks/useAccessStatus';
import { parseFunctionInvokeError } from '@/utils/supabaseFunctionErrors';
import type { StoryCharacter } from '@/shared/seasonalEpisodes';

import type { CharacterClassId } from '@/shared/characterClass';

interface StoryCharacterSetupProps { characterClass?: CharacterClassId; backLabel?: string; onDone?: () => void; onBack?: () => void; initialConsent?: boolean }

export function StoryCharacterSetup(props: StoryCharacterSetupProps) {
  const story = useStorybook();
  // Local photos, consent, previews and pending actions belong to one account.
  return <StoryCharacterSetupSession key={`${story.user?.id ?? 'signed-out'}:${props.characterClass ?? 'legacy'}`} story={story} {...props}/>;
}

function StoryCharacterSetupSession({ story, onDone, onBack, characterClass, backLabel = 'Change companion', initialConsent=false }: StoryCharacterSetupProps & { story: ReturnType<typeof useStorybook> }) {
  const activeSession = useRef(true);
  useEffect(() => { activeSession.current = true; return () => { activeSession.current = false; }; }, []);
  const access = useAccessStatus();
  const [mode, setMode] = useState<'avatar' | 'photo'>('photo');
  const [description, setDescription] = useState(''), [file, setFile] = useState<File | null>(null);
  const [consent, setConsent] = useState(initialConsent), [preview, setPreview] = useState<StoryCharacter | null>(null);
  const [saved, setSaved] = useState<StoryCharacter | null>(null), [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const current = saved || story.data?.characters.filter(character => character.approved_at && character.mode === story.data?.preferences.character_mode && (!characterClass || character.character_class === characterClass))
    .sort((a, b) => Date.parse(b.approved_at!) - Date.parse(a.approved_at!))[0];
  const shown = preview || (!editing ? current : undefined);
  const image = useStoryImage(shown?.image_path);
  const pending = busy || story.isSaving;
  const uploadInput = useRef<HTMLInputElement>(null), cameraInput = useRef<HTMLInputElement>(null);
  const [localPreview,setLocalPreview] = useState('');
  useEffect(() => { if(!file){setLocalPreview('');return;} const url=URL.createObjectURL(file);setLocalPreview(url);return()=>URL.revokeObjectURL(url); },[file]);
  async function selectFile(selected?:File) {
    if(!selected)return;setError('');setBusy(true);
    try {const prepared=await prepareStoryPhoto(selected);if(activeSession.current)setFile(prepared);} catch(e){if(activeSession.current)setError(e instanceof Error?e.message:'Could not open your photo.');} finally{if(activeSession.current)setBusy(false);}
  }
  async function pickPhoto(source:'camera'|'photos') {
    if(!Capacitor.isNativePlatform()){(source==='camera'?cameraInput:uploadInput).current?.click();return;}
    setError('');setBusy(true);
    try {
      const {Camera,CameraResultType,CameraSource}=await import('@capacitor/camera');
      const photo=await Camera.getPhoto({source:source==='camera'?CameraSource.Camera:CameraSource.Photos,resultType:CameraResultType.Uri,quality:90,width:1600,height:1600,correctOrientation:true});
      if(!activeSession.current)return;
      if(photo.webPath){const response=await fetch(photo.webPath);const prepared=await prepareStoryPhoto(await response.blob());if(activeSession.current)setFile(prepared);}
    } catch(e) {const message=e instanceof Error?e.message:String(e);if(activeSession.current&&!/cancel/i.test(message))setError('Could not access your photo. Check camera or photo access in device Settings, or try uploading another photo.');}
    finally{if(activeSession.current)setBusy(false);}
  }

  async function generate() {
    if (!story.user || !consent || pending || access.loading || !access.hasEntitlement) return;
    setBusy(true); setError(''); setMessage('');
    let path: string | undefined;
    try {
      await story.act({action:'begin_character'});
      if (!activeSession.current) return;
      if (mode === 'photo') {
        if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error('Choose a PNG, JPEG or WebP photo under 10 MB.');
        path = `${story.user.id}/references/${crypto.randomUUID()}.${file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]}`;
        const upload = await supabase.storage.from(STORY_BUCKET).upload(path, file);
        if (!activeSession.current) return;
        if (upload.error) throw upload.error;
      }
      const { data, error: invokeError } = await supabase.functions.invoke('cosmiq-character-preview', { body: { mode, description: mode === 'photo' ? '' : description, consent, reference_path: path, character_class: characterClass ?? current?.character_class ?? undefined } });
      if (!activeSession.current) return;
      if (invokeError) {
        const details = await parseFunctionInvokeError(invokeError);
        throw new Error(details.status === 403
          ? 'Character illustrations require active Cosmiq access. Continue with your companion and create your character after activating access.'
          : details.backendMessage || 'Preview unavailable. Please try again.');
      }
      if (data?.error || !data?.character?.id) throw new Error(data?.error || 'Preview unavailable. Please try again.');
      if (characterClass && data.character.character_class !== characterClass) throw new Error('Your class outfit could not be confirmed. Please try again.');
      setPreview(data.character);
    } catch (failure) { if (activeSession.current) setError(failure instanceof Error ? failure.message : 'Could not create preview.'); }
    finally {
      if (path) await supabase.storage.from(STORY_BUCKET).remove([path]).catch(() => undefined);
      if (activeSession.current) setBusy(false);
    }
  }
  async function approve() {
    if (!preview || pending) return;
    setBusy(true); setError('');
    try {
      await story.act({ action: 'approve_character', payload: { id: preview.id } });
      if (!activeSession.current) return;
      setSaved({ ...preview, approved_at: preview.approved_at || new Date().toISOString() });
      setEditing(false); setPreview(null);
      setMessage('Character saved. Your next Episodes will use this adventurer.');
      onDone?.();
    } catch { if (activeSession.current) setError('Could not save your character. Your preview is still here; please try again.'); }
    finally { if (activeSession.current) setBusy(false); }
  }
  function changeAppearance() {
    setMode(current?.mode || 'photo'); setDescription(current?.description || '');
    setEditing(true); setPreview(null); setConsent(initialConsent); setError(''); setMessage('');
  }
  return <section className="space-y-4 rounded-3xl border border-amber-200/15 bg-gradient-to-b from-[#17152d]/95 to-[#0b1220]/95 px-5 py-6 text-center shadow-[0_0_45px_rgba(160,120,220,0.12)]" aria-label="Your story character">
    {onBack && <Button variant="ghost" className="mr-auto flex gap-2 text-amber-100" disabled={pending} onClick={onBack}><ArrowLeft className="h-4 w-4" aria-hidden="true" />{backLabel}</Button>}
    <h2 className="font-display text-3xl leading-tight text-amber-100">{current && !editing && !preview ? 'Your story character' : 'You belong in the story'}</h2>
    <p className="mx-auto max-w-xs text-sm leading-relaxed text-slate-300">Step into the adventure! Upload your photo and become the hero of your own story, alongside your loyal companion.</p>
    {!shown && <StoryCharacterMirror photo={mode === 'photo' ? localPreview : undefined} />}
    {story.isLoading && !shown ? <p role="status">Loading your character…</p> : story.isError && !shown ? <p role="alert">Your saved character couldn’t be loaded. <Button variant="link" onClick={() => story.refetch()}>Try again</Button></p> : shown ? <StoryMotion kind="book"><div className="space-y-3">
      {image.data ? <div className="rounded-2xl border border-amber-100/10 bg-black/20 p-3"><img src={image.data} alt={preview ? 'Your character preview' : 'Your saved story character'} className="mx-auto block h-auto max-h-80 w-auto max-w-full object-contain" /></div> : image.isError ? <p role="alert">The illustration couldn’t be loaded. <Button variant="link" onClick={() => image.refetch()}>Reload image</Button></p> : <p role="status">Loading your illustration…</p>}
      {preview ? <><p className="text-sm">Approve this illustration for future Episodes. Earlier books keep their original artwork.</p><Button onClick={approve} disabled={!image.data || pending}>{pending ? 'Saving character…' : 'Approve this character'}</Button><Button variant="ghost" disabled={pending} onClick={() => { setPreview(null); setEditing(true); }}>Adjust appearance</Button></> : <><p className="flex items-center gap-2 text-sm text-emerald-400"><CheckCircle2 className="h-4 w-4" />Saved · Used in future Episodes</p><Button variant="outline" disabled={pending} onClick={changeAppearance}>Change my character</Button></>}
    </div></StoryMotion> : <>
      {mode === 'avatar' && <label className="block text-left text-sm">Face and hair<textarea className="mt-1 min-h-24 w-full rounded-xl border bg-background p-3" maxLength={1200} value={description} disabled={pending} onChange={event => setDescription(event.target.value)} placeholder="Describe your character’s face and hair…" /></label>}
      {mode === 'photo' && <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2"><Button className="gap-2 border-amber-100/20 bg-white/5 px-2" variant="outline" disabled={pending} onClick={()=>void pickPhoto('camera')}><Camera className="h-4 w-4" aria-hidden="true"/>Take a photo</Button><Button className="gap-2 border-amber-100/20 bg-white/5 px-2" variant="outline" disabled={pending} onClick={()=>void pickPhoto('photos')}><ImagePlus className="h-4 w-4" aria-hidden="true"/>Upload a photo</Button></div>
        <Input ref={uploadInput} type="file" accept="image/*" className="hidden" aria-label="Upload your photo" onChange={event=>{void selectFile(event.target.files?.[0]);event.target.value='';}}/>
        <Input ref={cameraInput} type="file" accept="image/*" capture="user" className="hidden" aria-label="Take your photo" onChange={event=>{void selectFile(event.target.files?.[0]);event.target.value='';}}/>
        <p className="text-xs text-muted-foreground">Your photo is only uploaded when you create a preview.</p>
      </div>}
      <Button variant="link" className="h-auto p-0 text-sm" disabled={pending} onClick={() => { setMode(mode === 'photo' ? 'avatar' : 'photo'); setError(''); }}>{mode === 'photo' ? 'Create a character instead' : 'Use my photo instead'}</Button>
      {!initialConsent && <label className="flex gap-3 text-left text-sm"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} disabled={pending} />I allow my description{mode === 'photo' ? ' and my own photo' : ''} to be sent to OpenAI to create a private illustrated preview. The uploaded photo is deleted after processing; the illustration is kept for my books.</label>}
      {!access.loading && !access.hasEntitlement && <p role="status" className="text-sm text-muted-foreground">Your access could not be confirmed. Retry your access check, or continue with your companion and add your photo later in Settings.</p>}
      {!access.loading && !access.hasEntitlement && <Button variant="outline" onClick={()=>void access.retry?.()}>Retry access check</Button>}
      <Button className="w-full bg-gradient-to-r from-[#d6b76c] to-[#f5e5b5] text-slate-950 hover:brightness-110" onClick={generate} disabled={pending || access.loading || !access.hasEntitlement || !consent || (mode === 'avatar' && !description.trim()) || (mode === 'photo' && !file)}>{busy ? 'Illustrating your character…' : 'Create preview'}</Button>
      {current && <Button variant="ghost" disabled={pending} onClick={() => setEditing(false)}>Keep my saved character</Button>}
    </>}
    {message && <p role="status" className="text-sm text-emerald-400">{message}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button className="w-full text-slate-300" variant="ghost" disabled={pending || (!onDone && story.isLoading)} onClick={async () => {
      if (onDone && current) { onDone(); return; }
      setError('');
      try { await story.act({ action: 'choose_companion' }); if (!activeSession.current) return; setSaved(null); setEditing(false); setPreview(null); setMessage('Your story will follow your companion only.'); onDone?.(); }
      catch { if (activeSession.current) setError('Could not save your preference.'); }
    }}>{onDone ? current ? 'Continue' : 'Skip for now' : 'Follow my companion only'}</Button>
  </section>;
}
