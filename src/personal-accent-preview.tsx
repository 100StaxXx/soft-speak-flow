import React, {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {createPortal} from 'react-dom';
import {CalendarDays,Plus,Send} from 'lucide-react';
import {ThemeProvider} from './contexts/ThemeContext';
import {FAVORITE_COLORS} from './config/companionCatalog';
import {CalendarWeekStrip} from './components/calendar/CalendarWeekStrip';
import {Button} from './components/ui/button';
import {Checkbox} from './components/ui/checkbox';
import {Switch} from './components/ui/switch';
import {InterestBubbles} from './features/quest-planner/InterestBubbles';
import './index.css';
function Preview(){
 const [color,setColor]=useState('#52b7ff'),[date,setDate]=useState(new Date(2026,10,2)),[interests,setInterests]=useState(['Read more']);
 return <ThemeProvider favoriteColor={color}><main className="mx-auto max-w-md space-y-5 p-5 text-foreground">
 <label className="flex items-center justify-between gap-3 text-sm">Your onboarding color<select aria-label="Your onboarding color" className="rounded-xl bg-slate-800 p-2" value={color} onChange={e=>setColor(e.target.value)}>{FAVORITE_COLORS.map(c=><option key={c.value} value={c.value}>{c.label}</option>)}<option value="#ffffff">White (legacy)</option><option value="#000000">Black (legacy)</option></select></label>
 <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-800 to-cyan-950 p-3"><header className="mb-4 flex items-center justify-between"><h1 className="text-xl font-semibold">November</h1><CalendarDays size={19}/></header><CalendarWeekStrip selectedDate={date} onDateSelect={setDate} tasksPerDay={Object.fromEntries(Array.from({length:7},(_,i)=>[`2026-11-0${i+1}`,1]))}/></section>
 <div className="flex items-center justify-between rounded-2xl border border-white/10 p-4"><span className="flex items-center gap-2 text-cosmiq-glow"><CalendarDays/>Agenda</span><Button><Plus/>Add quest</Button></div>
 <div className="flex items-center justify-between rounded-2xl border border-white/10 p-4"><label className="flex items-center gap-2"><Checkbox defaultChecked/>Daily reading</label><Switch aria-label="Reminders" defaultChecked/></div>
 <InterestBubbles label="Interests" catalog={['Read more','Build strength','Learn a language']} value={interests} onChange={setInterests}/>
 <div className="flex gap-2"><Button variant="cta" className="flex-1">Build my plan</Button><Button aria-label="Send message" size="icon"><Send/></Button></div>
 {createPortal(<div className="agenda-quest-theme mx-auto mb-8 max-w-sm rounded-2xl border border-border bg-card p-4"><h2 className="mb-3 text-sm text-foreground">Quest editor</h2><Button className="w-full">Save quest</Button></div>,document.body)}
 </main></ThemeProvider>;
}
if(import.meta.env.DEV)createRoot(document.getElementById('root')!).render(<Preview/>);
