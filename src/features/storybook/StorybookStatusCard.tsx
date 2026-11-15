import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { storybookStatus } from './storybookStatus';

export function StorybookStatusCard({status,retrying=false,disabled=false,onSettings,onRetry,onReadLast}:{
 status:ReturnType<typeof storybookStatus>;retrying?:boolean;disabled?:boolean;onSettings:()=>void;onRetry:()=>void;onReadLast?:()=>void;
}) {
 return <section className="rounded-3xl border border-amber-100/20 bg-slate-950/70 p-5" aria-label="Story status">
   <BookOpen aria-hidden="true" className="mb-3 h-5 w-5 text-amber-100"/>
   <h3 className="font-serif text-xl text-amber-50">{status.title}</h3>
   <p className="mt-2 text-sm leading-relaxed text-amber-50/75">{status.description}</p>
   {status.action==='settings'&&<Button variant="outline" className="mt-4" onClick={onSettings}>Story settings</Button>}
   {onReadLast&&<Button variant="secondary" className="mr-2 mt-4" onClick={onReadLast}>Read last available chapter</Button>}
   {status.action==='retry'&&<Button variant="outline" className="mt-4" disabled={disabled} onClick={onRetry}>{retrying?'Restarting chapter…':'Try creating chapter again'}</Button>}
  </section>;
}
