import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Volume2, Square, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useStoryReading } from '@/hooks/useStoryReading';
import { iosAudioManager } from '@/utils/iosAudio';
import { globalAudio } from '@/utils/globalAudio';
import { readStoryMetadata } from '@/shared/storyExperience';

export function StoryReader({sourceType,sourceId,companionId,userId,title,text,recap,metadata,isActive=true}: {
 sourceType:'story'|'postcard';sourceId:string;companionId?:string;userId?:string;title:string;text:string;recap?:string;metadata?:unknown;isActive?:boolean;
}) {
 const reading=useStoryReading(companionId,userId);
 const row=reading.data.find(r=>r.source_id===sourceId && r.source_type===sourceType);
 const area=useRef<HTMLDivElement>(null), restored=useRef(false), timer=useRef<ReturnType<typeof setTimeout>>();
 const [size,setSize]=useState(()=>{try{return localStorage.getItem('cosmiq:story-text-size')==='large'?'large':'regular';}catch{return'regular';}});
 const [speaking,setSpeaking]=useState(false), [audioError,setAudioError]=useState('');
 const pendingSave=useRef<null | (()=>void)>(null);
 const flush=useCallback(()=>{clearTimeout(timer.current);const save=pendingSave.current;pendingSave.current=null;save?.();},[]);
 const speech=useRef<SpeechSynthesisUtterance|null>(null);
 const available=typeof window!=='undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
 const stop=useCallback(()=>{const active=speech.current;speech.current=null;if(active && available)window.speechSynthesis.cancel();setSpeaking(false);},[available]);
 useEffect(()=>{
  restored.current=false;
  return()=>{flush();if(speech.current && available)window.speechSynthesis.cancel();speech.current=null;};
 },[sourceId,sourceType,userId,companionId,available,flush]);
 useEffect(()=>{
  if(!isActive){flush();stop();return;}
  if(restored.current || !area.current || reading.isLoading)return;
  area.current.scrollTop=(row?.position||0)*Math.max(0,area.current.scrollHeight-area.current.clientHeight);
  restored.current=true;
  void reading.save(sourceType,sourceId,row?.position||0);
 },[sourceId,sourceType,userId,companionId,isActive,reading.isLoading,reading.save,row?.position,stop,flush]);
 useEffect(()=>{
  const onHidden=()=>{if(document.hidden){flush();stop();}};
  const onPlay=()=>stop();
  const unsubscribe=globalAudio.subscribe(muted=>{if(muted)stop();});
  document.addEventListener('visibilitychange',onHidden);
  document.addEventListener('play',onPlay,true);
  window.addEventListener('cosmiq:stop-story-narration',onPlay);
  return()=>{unsubscribe();document.removeEventListener('visibilitychange',onHidden);document.removeEventListener('play',onPlay,true);window.removeEventListener('cosmiq:stop-story-narration',onPlay);};
 },[stop,flush]);
 const listen=()=>{
  if(!available || !isActive)return;
  if(speaking){stop();return;}
  if(globalAudio.getMuted()){setAudioError('Turn sound on to listen.');return;}
  if(iosAudioManager.hasActiveAudio() || [...document.querySelectorAll('audio,video')].some(e=>!(e as HTMLMediaElement).paused && !(e as HTMLMediaElement).muted)){setAudioError('Pause other audio before listening to this chapter.');return;}
  window.dispatchEvent(new Event('cosmiq:stop-story-narration'));
  const utterance=new SpeechSynthesisUtterance(`${title}. ${text}`);utterance.rate=0.93;
  utterance.onend=()=>{if(speech.current!==utterance)return;speech.current=null;setSpeaking(false);};utterance.onerror=()=>{if(speech.current!==utterance)return;speech.current=null;setSpeaking(false);setAudioError('Narration is unavailable right now. You can keep reading.');};
  speech.current=utterance;setAudioError('');setSpeaking(true);window.speechSynthesis.speak(utterance);
 };
 return <section className="rounded-2xl border border-white/10 bg-slate-950/85 p-4 sm:p-6 text-slate-100" aria-label="Chapter reader">
  {recap && <details className="mb-4 text-sm text-slate-300"><summary className="min-h-11 cursor-pointer py-3">Previously…</summary><p className="pb-3 leading-relaxed">{recap}</p></details>}
  <div className="mb-4 flex flex-wrap gap-2 items-center">
   <BookOpen className="h-4 w-4" aria-hidden="true"/>
   <Button variant="outline" className="min-h-11 bg-white/5 text-white" onClick={()=>{const next=size==='large'?'regular':'large';setSize(next);try{localStorage.setItem('cosmiq:story-text-size',next);}catch{/* optional preference */}}} aria-pressed={size==='large'}>Larger text</Button>
   {available && <Button variant="outline" className="min-h-11 bg-white/5 text-white" onClick={listen}>{speaking?<Square className="mr-2 h-4 w-4"/>:<Volume2 className="mr-2 h-4 w-4"/>}{speaking?'Stop narration':'Listen'}</Button>}
  </div>
  {audioError && <p role="status" className="mb-3 text-sm text-amber-200">{audioError}</p>}
  <div ref={area} tabIndex={0} aria-label={`${title} text`} className={`max-h-[60svh] overflow-y-auto overscroll-contain whitespace-pre-wrap pr-2 leading-[1.85] ${size==='large'?'text-xl':'text-base sm:text-lg'}`} onScroll={()=>{
   if(!restored.current || !isActive || !area.current)return;
   const el=area.current;const position=el.scrollHeight>el.clientHeight?el.scrollTop/(el.scrollHeight-el.clientHeight):0;
   clearTimeout(timer.current);pendingSave.current=()=>void reading.save(sourceType,sourceId,position);timer.current=setTimeout(flush,500);
  }}>{text}</div>
  {readStoryMetadata(metadata).consequences?.map(c=><details key={c.memory_id} className="mt-5 border-t border-white/10 pt-3 text-sm"><summary className="min-h-11 cursor-pointer text-cyan-200 py-2">{c.resolved?'A thread resolved':'An earlier choice remembered'}</summary><p className="text-slate-300">{c.summary}</p><blockquote className="mt-2 border-l-2 border-cyan-300 pl-3">{c.evidence}</blockquote></details>)}
  <Button variant="ghost" className="mt-4 min-h-11 text-cyan-200" onClick={()=>{clearTimeout(timer.current);pendingSave.current=null;void reading.save(sourceType,sourceId,1,true);}}><Check className="mr-2 h-4 w-4"/>{row?.finished_at?'Chapter read':'Mark as read'}</Button>
  {row?.pending && <p className="text-xs text-slate-400" role="status">Reading position saved on this device; sync will retry when connected.</p>}
 </section>;
}
