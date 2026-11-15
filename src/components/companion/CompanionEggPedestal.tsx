import { CompanionHabitatVideo } from './CompanionHabitatVideo';
import type { CSSProperties } from 'react';
import { coerceCompanionElementId } from '@/config/companionCatalog';

// Alpha-content bounds of the shipped sprites. Align the shell's base with the
// pedestal, rather than aligning transparent canvas edges.
const BOUNDS = {fire:[78,966], ice:[80,963], storm:[88,959], nature:[91,936], void:[74,963], light:[95,954]} as const;
export function eggPedestalPlacement(element: string, source: string): CSSProperties {
  const modern = source.includes('/v3/');
  const [top, bottom] = modern ? BOUNDS[coerceCompanionElementId(element)] : [124,813];
  const canvas = modern ? 1024 : 900;
  const height = 40 * canvas / (bottom-top);
  const width = height * 3/4;
  return {position:'absolute',height:height+'%',width:width+'%',left:(100-width)/2+'%',top:(68.7-height*bottom/canvas)+'%'};
}
export function CompanionEggPedestal({active=false}:{active?:boolean}){
 return <div className="pointer-events-none absolute inset-0" data-testid="companion-egg-pedestal" aria-hidden="true">
  <CompanionHabitatVideo element="void" stage={0} src="/onboarding-cinema/egg-pedestal.mp4" poster="/onboarding-cinema/egg-pedestal.webp" active={active}/>
  <div className="absolute rounded-[50%] bg-black/50 blur-sm" style={{top:'67%',left:'41%',width:'18%',height:'3%'}}/>
 </div>;
}
