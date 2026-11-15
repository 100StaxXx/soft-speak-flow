import {useRef,useState} from 'react';
import {ArrowLeft,ChevronLeft,ChevronRight,Loader2} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {CompanionSpeciesReveal} from '@/components/onboarding/CompanionSpeciesReveal';
import {COMPANION_PRESETS,COMPANION_ELEMENTS,COMPANION_STORY_TONES,FAVORITE_COLORS,getCompanionEggLabel,type CompanionElementId,type CompanionStoryTone} from '@/config/companionCatalog';
import {isPilotCompanionElement} from '@/config/companionPilotAvailability';
import {getUniversalEggAssetUrl} from '@/lib/companionAssetResolver';
import {normalizeCompanionCustomName} from '@/lib/companionName';
import {cn} from '@/lib/utils';

export interface AICompanionCreationData {
  favoriteColor: string;
  spiritAnimal: string;
  coreElement: CompanionElementId;
  storyTone: CompanionStoryTone;
  companionName?: string | null;
}

interface AICompanionCreatorProps {
  onComplete: (data: AICompanionCreationData) => void;
  storyTone: CompanionStoryTone;
  isLoading?: boolean;
  layout?: "fullscreen" | "compact";
  allowToneSelection?: boolean;
  initialFavoriteColor?: string | null;
  initialSpiritAnimal?: string | null;
  initialElement?: CompanionElementId | null;
  initialCompanionName?: string | null;
  onBack?: () => void;
  title?: string;
  description?: string;
  submitLabel?: string;
}


export function AICompanionCreator({onComplete,storyTone,isLoading=false,layout='fullscreen',allowToneSelection=false,initialFavoriteColor,initialSpiritAnimal,initialElement='fire',initialCompanionName,onBack,submitLabel='Create Egg'}:AICompanionCreatorProps) {
  const [index,setIndex]=useState(()=>Math.max(0,COMPANION_PRESETS.findIndex(item=>item.displayName.toLowerCase()===initialSpiritAnimal?.toLowerCase()||item.id===initialSpiritAnimal?.toLowerCase())));
  const [color,setColor]=useState(()=>FAVORITE_COLORS.some(item=>item.value===initialFavoriteColor)?initialFavoriteColor!:FAVORITE_COLORS[0].value);
  const [element,setElement]=useState<CompanionElementId>(()=>initialElement&&isPilotCompanionElement(initialElement)?initialElement:'fire');
  const [tone,setTone]=useState(storyTone);
  const touch=useRef<{x:number;y:number}|null>(null);
  const submitting=useRef(false);
  const species=COMPANION_PRESETS[index];
  function rotate(direction:number){if(!isLoading)setIndex(current=>(current+direction+COMPANION_PRESETS.length)%COMPANION_PRESETS.length);}
  return <div className={cn('relative z-10 mx-auto flex w-full max-w-lg flex-col justify-center gap-6 px-5 text-white',layout==='fullscreen'?'min-h-[100dvh] pt-safe-lg pb-safe-lg':'py-5')}>
    {onBack&&<Button variant="ghost" className="h-9 w-9 p-0 text-amber-100/80" aria-label="Back" disabled={isLoading} onClick={onBack}><ArrowLeft className="h-5 w-5"/></Button>}
    <h1 className="text-center font-cinzel text-3xl text-amber-100">Species</h1>
    <div role="region" aria-label="Choose your companion species" aria-roledescription="carousel" tabIndex={0} className="relative rounded-3xl outline-none focus-visible:ring-1 focus-visible:ring-amber-100/50" onKeyDown={event=>{if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();rotate(event.key==='ArrowLeft'?-1:1);}}} onTouchStart={event=>{const point=event.touches[0];touch.current={x:point.clientX,y:point.clientY};}} onTouchEnd={event=>{const point=event.changedTouches[0],start=touch.current;touch.current=null;if(start&&Math.abs(point.clientX-start.x)>45&&Math.abs(point.clientX-start.x)>Math.abs(point.clientY-start.y))rotate(point.clientX<start.x?1:-1);}}>
      <CompanionSpeciesReveal species={species} element={element}/>
      <button type="button" aria-label="Previous species" disabled={isLoading} onClick={()=>rotate(-1)} className="absolute left-0 top-24 flex h-11 w-11 items-center justify-center rounded-full text-amber-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-amber-100"><ChevronLeft/></button>
      <button type="button" aria-label="Next species" disabled={isLoading} onClick={()=>rotate(1)} className="absolute right-0 top-24 flex h-11 w-11 items-center justify-center rounded-full text-amber-100 hover:bg-white/10 focus-visible:outline focus-visible:outline-amber-100"><ChevronRight/></button>
      <p className="text-center text-xs tracking-[.2em] text-amber-100/55">{index+1} / {COMPANION_PRESETS.length}</p>
    </div>
    <div role="group" aria-label="Favorite Color" className="flex flex-wrap items-center justify-center gap-2.5">
      {FAVORITE_COLORS.map(item=><button key={item.value} type="button" aria-label={item.label} aria-pressed={color===item.value} disabled={isLoading} onClick={()=>setColor(item.value)} className={cn('h-8 w-8 rounded-full border-2 transition-transform motion-reduce:transition-none focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-amber-100',color===item.value?'scale-110 border-amber-100 ring-2 ring-amber-100/25 ring-offset-2 ring-offset-slate-950':'border-white/25')} style={{backgroundColor:item.value}}/>) }
    </div>
    <div role="group" aria-label="Egg Element" className="grid grid-cols-3 gap-2 sm:grid-cols-6">
      {COMPANION_ELEMENTS.map(item=><button key={item.id} type="button" aria-label={`Select ${getCompanionEggLabel(item.id)}`} aria-pressed={element===item.id} disabled={isLoading||!isPilotCompanionElement(item.id)} onClick={()=>setElement(item.id)} className={cn('flex min-h-14 items-center justify-center gap-1.5 rounded-2xl border px-2 py-2 text-xs transition-colors duration-500 focus-visible:outline focus-visible:outline-amber-100 sm:flex-col',element===item.id?'border-amber-100/60 bg-amber-100/10 text-amber-100':'border-white/10 bg-black/10 text-white/65')}><img src={getUniversalEggAssetUrl(item.id)} alt="" className="h-7 w-7 object-contain"/>{item.label}</button>)}
    </div>
    {allowToneSelection&&<label className="text-sm text-white/75">Story tone<select className="ml-3 rounded-lg bg-slate-900 p-2" value={tone} disabled={isLoading} onChange={event=>setTone(event.target.value as CompanionStoryTone)}>{COMPANION_STORY_TONES.map(item=><option key={item.value} value={item.value}>{item.label}</option>)}</select></label>}
    <Button disabled={isLoading} className="mx-auto w-full max-w-xs rounded-full bg-amber-100 py-6 text-slate-950 hover:bg-amber-200" onClick={()=>{if(isLoading||submitting.current)return;submitting.current=true;try{onComplete({favoriteColor:color,spiritAnimal:species.displayName,coreElement:element,storyTone:tone,companionName:normalizeCompanionCustomName(initialCompanionName)});}finally{submitting.current=false;}}}>{isLoading?<><Loader2 className="mr-2 h-4 w-4 animate-spin"/>Preparing…</>:submitLabel}</Button>
  </div>;
}
