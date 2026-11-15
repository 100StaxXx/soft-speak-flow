import {Button} from '@/components/ui/button';
import {useGrowthEvidence} from './useGrowthEvidence';
import {growthAwardItems} from './growthEvidence';
import type {AttributeType} from '@/config/attributeDescriptions';
export function StatGrowthEvidence({attribute}:{attribute:AttributeType}){
 const data=useGrowthEvidence();
 const awards = data.data ? growthAwardItems(attribute,data.data.events,data.data.quests) : [];
 return <section className="space-y-2 border-t border-white/15 pt-3"><h4 className="font-semibold">Recent recorded growth</h4><p className="text-xs text-slate-300">These are your companion’s adventure traits, not a measurement of your abilities or worth.</p>
 {data.isLoading?<p role="status">Loading recorded awards…</p>:data.isError?<p role="alert">Awards could not load. <Button variant="link" onClick={()=>void data.refetch()}>Retry</Button></p>:data.data&&<><p>+{data.data.totals[attribute]} direct points · {data.data.window.label}</p><p className="text-xs text-slate-400">Direct awards from saved activity. The latest 10 items are shown below. Bonus echo gains and older growth are not included in this total.</p>{awards.length?<ul className="space-y-2">{awards.slice(0,10).map(e=><li key={e.id} className="flex justify-between gap-3"><span>{e.title}</span><span>+{e.points}</span></li>)}</ul>:<p>No direct awards recorded for this trait in this window. There is no need to balance your stats.</p>}</>}
 </section>;
}
