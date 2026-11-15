import { useRef, useState } from 'react';
import { ACTIVITY_LABELS,BADGE_ACTIVITY_TYPES,type ActivityCategory,type BadgeProject } from '@/shared/badgeActivity';
import { Button } from '@/components/ui/button';
const field='mt-2 w-full min-h-12 rounded-xl border border-white/15 bg-black/25 px-3 py-3 text-base';
export function BadgeActivityForm({projects,today,act}:{projects:BadgeProject[];today:string;act:(action:string,payload:Record<string,unknown>)=>Promise<unknown>}){
 const [project,setProject]=useState('');const [category,setCategory]=useState<ActivityCategory>('learning');const [tag,setTag]=useState('book');const [title,setTitle]=useState('');
 const [day,setDay]=useState(today);const [kind,setKind]=useState('session');const [unit,setUnit]=useState('pages');const [amount,setAmount]=useState('');const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
 const lock=useRef(false);const pendingProject=useRef<string|null>(null);
 const [createdProject,setCreatedProject]=useState<BadgeProject|null>(null);
 const displayedProjects=createdProject&&!projects.some(p=>p.id===createdProject.id)?[createdProject,...projects]:projects;
 const selected=displayedProjects.find(p=>p.id===project);const learning=(selected?.category||category)==='learning';
 async function save(e:React.FormEvent){e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage('');try{
  let id=project;
  if(!id){id=pendingProject.current||crypto.randomUUID();pendingProject.current=id;await act('project',{id,title:title.trim(),category,tag});setCreatedProject({id,title:title.trim(),category,tag,created_at:today});setProject(id);}
  await act('log',{project_id:id,day,kind,unit:kind==='progress'?unit:'',amount:kind==='progress'?Number(amount):0});
  setMessage('Saved. Your collection will update from your progress.');
 }catch(error){setMessage(error instanceof Error?error.message:'Your activity could not save. Try again.');}finally{lock.current=false;setBusy(false);}}
 return <form onSubmit={save} className="space-y-4">
  <p className="text-sm text-muted-foreground">For things you do away from the app. Record what you actually did. One session per project per day counts; repeat taps do not add more.</p>
  <label className="block text-sm">Project or activity<select className={field} value={project} onChange={e=>{setProject(e.target.value);pendingProject.current=null;setKind('session');}}><option value="">Start a new record</option>{displayedProjects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label>
  {!project&&<><div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="block text-sm">Collection<select className={field} value={category} onChange={e=>{const c=e.target.value as ActivityCategory;setCategory(c);setTag(BADGE_ACTIVITY_TYPES[c][0]);setKind('session');}}>{Object.entries(ACTIVITY_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label><label className="block text-sm">Activity type<select className={field} value={tag} onChange={e=>setTag(e.target.value)}>{BADGE_ACTIVITY_TYPES[category].map(t=><option key={t} value={t}>{t.replaceAll('_',' ')}</option>)}</select></label></div>
  <label className="block text-sm">Name<input className={field} required maxLength={80} placeholder="A book, recipe, project, or routine" value={title} onChange={e=>setTitle(e.target.value)}/></label></>}
  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="block text-sm">Date<input className={field+' min-w-0'} type="date" required max={today} value={day} onChange={e=>setDay(e.target.value)}/></label>
  <label className="block text-sm">What did you do?<select className={field} value={kind} onChange={e=>setKind(e.target.value)}><option value="session">Spent time on it</option><option value="finish">Finished the project</option>{learning&&<option value="progress">Updated pages or chapters</option>}</select></label></div>
  {kind==='finish'&&<p className="text-sm text-muted-foreground">First record activity on at least two different days. A project can be finished once.</p>}
  {kind==='progress'&&<div className="grid grid-cols-2 gap-4"><label className="block text-sm">Total so far<input className={field} type="number" min={1} max={100000} step={1} required value={amount} onChange={e=>setAmount(e.target.value)}/></label><label className="block text-sm">Unit<select className={field} value={unit} onChange={e=>setUnit(e.target.value)}><option value="pages">Pages</option><option value="chapters">Chapters</option></select></label><p className="col-span-2 text-sm text-muted-foreground">Enter your total for this project, not an extra amount. Totals are never added twice.</p></div>}
  {message&&<p role="status" className="text-sm">{message}</p>}
  <Button disabled={busy} className="w-full min-h-12 rounded-xl">{busy?'Saving…':'Save progress'}</Button>
 </form>;
}
