import { useState, useRef, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import { LegalDocumentViewer } from '@/components/LegalDocumentViewer';

export interface OnboardingPermissions { stories: boolean; photo: boolean; notifications: boolean; learning: boolean }
interface StoryPrologueProps { onComplete: (name: string, permissions?: OnboardingPermissions) => void }

export const StoryPrologue = ({onComplete}:StoryPrologueProps) => {
  const reduced=useReducedMotion();
  const [step,setStep]=useState<'name'|'permissions'>('name');
  const [name,setName]=useState('');
  const [legalAccepted,setLegalAccepted]=useState(false);
  const [personalizationAllowed,setPersonalizationAllowed]=useState(false);
  const [showTerms,setShowTerms]=useState(false),[showPrivacy,setShowPrivacy]=useState(false);
  const heading=useRef<HTMLHeadingElement>(null);
  const entrance=(delay:number,duration=1.4)=>({initial:reduced?false as const:{opacity:0,y:10},animate:{opacity:1,y:0},transition:{delay:reduced?0:delay,duration:reduced?0:duration,ease:'easeOut' as const}});
  useEffect(()=>{if(step==='permissions')heading.current?.focus({preventScroll:true});},[step]);
  const canContinue=name.trim().length>=2&&legalAccepted;
  function finish(){if(canContinue)onComplete(name.trim(),{stories:personalizationAllowed,photo:personalizationAllowed,learning:personalizationAllowed,notifications:true});}
  const link='cursor-pointer text-amber-200 underline underline-offset-4 hover:text-amber-100';

  return <div className="relative flex min-h-[100dvh] flex-col items-center justify-center overflow-y-auto px-6 pt-safe pb-safe-lg text-white">
    <div aria-hidden="true" className="pointer-events-none fixed inset-0">
      <img src="/onboarding-cinema/invitation-welcome.jpg" alt="" className="h-full w-full object-cover"/>
      <div className="absolute inset-0 bg-gradient-to-t from-[#100d22]/90 via-transparent to-[#100d22]/25"/>
      <motion.div className="absolute inset-0 bg-[#100d22]" initial={{opacity:reduced?0.45:0}} animate={{opacity:step==='name'?0.45:0.65}} transition={{duration:reduced?0:2}}/>
    </div>
    {step==='name'?<form key="name" className="relative z-10 w-full max-w-md space-y-12 py-16 text-center" onSubmit={event=>{event.preventDefault();if(name.trim().length>=2)setStep('permissions');}}>
      <motion.h1 {...entrance(0.8,1.8)} className="font-cinzel text-[clamp(2.5rem,11vw,4.5rem)] font-semibold leading-tight tracking-wide text-amber-100 drop-shadow-[0_2px_20px_rgba(255,211,109,0.35)]">
        <span className="bg-gradient-to-b from-[#fff4cc] via-[#efd58b] to-[#b98a36] bg-clip-text text-transparent">What’s Your Name?</span>
      </motion.h1>
      <motion.div {...entrance(2.0,1.6)} className="mx-auto max-w-xs">
        <label htmlFor="traveler-name" className="sr-only">Your name</label>
        <input id="traveler-name" value={name} onChange={event=>setName(event.target.value)} maxLength={30} autoComplete="given-name" enterKeyHint="next" placeholder="Your name" className="w-full appearance-none rounded-none border-0 border-b border-amber-100/45 bg-transparent px-2 py-4 text-center font-cormorant text-3xl text-amber-50 caret-amber-200 shadow-none outline-none placeholder:text-amber-100/40 focus:border-amber-100 focus:ring-0"/>
      </motion.div>
      <motion.div {...entrance(3.0,1.2)}><Button type="submit" disabled={name.trim().length<2} aria-label="Continue" className="h-14 w-14 rounded-full border border-amber-100/40 bg-transparent p-0 text-amber-100 hover:bg-amber-100/10 disabled:opacity-30"><ArrowRight className="h-6 w-6"/></Button></motion.div>
    </form>:<div key="permissions" className="relative z-10 w-full max-w-md space-y-8 py-12">
      <motion.div {...entrance(0,1.2)} className="text-center"><h1 ref={heading} tabIndex={-1} className="font-cinzel text-3xl leading-tight text-amber-100 outline-none">Your journey, your choice</h1><p className="mt-4 text-sm text-white/75">Your first 14 days are on us. No payment needed.</p></motion.div>
      <motion.div {...entrance(0.4)} className="space-y-7">
        <div className="flex items-start gap-3">
          <Checkbox id="legal" checked={legalAccepted} onCheckedChange={value=>setLegalAccepted(value===true)} className="mt-1 border-white/50"/>
          <div className="space-y-2 text-sm"><label htmlFor="legal" className="leading-relaxed text-white/90">I’m 13+ and agree to the terms.</label>
            <details className="text-xs leading-relaxed text-white/70"><summary className={link}>Terms &amp; privacy</summary><p className="mt-3">I accept the <button type="button" onClick={()=>setShowTerms(true)} className={link}>Terms of Service</button>, <button type="button" onClick={()=>setShowPrivacy(true)} className={link}>Privacy Policy</button>, and <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener noreferrer" className={link}>Apple’s EULA</a>.</p></details>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox id="personalization" checked={personalizationAllowed} onCheckedChange={value=>setPersonalizationAllowed(value===true)} aria-describedby="personalization-description" className="mt-1 border-white/50"/>
          <div className="space-y-2 text-sm"><label htmlFor="personalization" className="leading-relaxed text-white/90">Personalize my experience (optional).</label>
            <details className="text-xs leading-relaxed text-white/70"><summary className={link}>How personalization works</summary>
              <p id="personalization-description" className="mt-3">Allow my activity and any photo or appearance description I choose to share to be sent to OpenAI for personalized stories, character artwork, and suggestions. Optional; change anytime in Settings.</p>
              <p className="mt-2">Completed quest titles, campaign milestones, companion evolutions, approved character and story choices help create private stories when you ask. Planning and quest activity help personalize suggestions. Journal entries and other people’s private activity are excluded. If you choose to create an illustrated character, your own photo or appearance description is used; the source photo is deleted after processing and the illustration is saved.</p>
            </details>
          </div>
        </div>
      </motion.div>
      <motion.div {...entrance(0.9)} className="space-y-4"><Button onClick={finish} disabled={!canContinue} className="w-full rounded-full bg-amber-100 py-6 text-base font-semibold text-slate-950 hover:bg-amber-200">Begin My Journey<ArrowRight className="ml-2 h-5 w-5"/></Button><Button variant="ghost" onClick={()=>setStep('name')} className="w-full text-white/75"><ArrowLeft className="mr-2 h-4 w-4"/>Back</Button></motion.div>
    </div>}
    <LegalDocumentViewer open={showTerms} onOpenChange={setShowTerms} documentType="terms"/>
    <LegalDocumentViewer open={showPrivacy} onOpenChange={setShowPrivacy} documentType="privacy"/>
  </div>;
};
