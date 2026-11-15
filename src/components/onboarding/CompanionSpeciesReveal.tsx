import {AnimatePresence,motion,useReducedMotion} from 'framer-motion';
import {COMPANION_ELEMENTS,COMPANION_ONBOARDING_SILHOUETTE_SOURCES,type CompanionElementId,type CompanionPresetDefinition} from '@/config/companionCatalog';

/** A glimpse of the chosen lineage, deliberately not a premature hatch reveal. */
export function CompanionSpeciesReveal({species,element}:{species:CompanionPresetDefinition;element:CompanionElementId}) {
  const reduced=useReducedMotion();
  const palette=COMPANION_ELEMENTS.find(item=>item.id===element)!;
  return <section aria-label="Your chosen companion lineage" className="relative isolate px-8 pb-3 pt-3 text-center">
    <div className="relative mx-auto h-52 w-full max-w-xs">
      <div aria-hidden="true" className="absolute inset-x-7 bottom-3 h-8 rounded-[50%] border border-amber-100/25 bg-amber-100/5 shadow-[0_0_30px_#e9cd7133]"/>
      <AnimatePresence initial={false}>
        <motion.div key={species.id} className="absolute inset-0 flex items-center justify-center" initial={reduced?false:{opacity:0,scale:0.95}} animate={{opacity:1,scale:1}} exit={{opacity:0}} transition={{duration:reduced?0:0.8,ease:'easeOut'}}>
          <motion.img src={COMPANION_ONBOARDING_SILHOUETTE_SOURCES[species.id]} alt={`${species.displayName} lineage silhouette`} className="h-40 w-48 object-contain" style={{filter:`brightness(0) invert(1) drop-shadow(0 0 8px ${palette.accentColor})`}} animate={reduced?{y:0}:{y:[0,-7,0]}} transition={{duration:7,repeat:Infinity,ease:'easeInOut'}}/>
        </motion.div>
      </AnimatePresence>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <h2 className="font-cinzel text-3xl text-amber-50">{species.displayName}</h2>
      
    </div>
    <p className="mx-auto mt-3 min-h-12 max-w-sm text-sm leading-6 text-white/75">{species.revealCopy}</p>
  </section>;
}
