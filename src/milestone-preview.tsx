import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MilestoneCelebrationView } from './components/celebrations/MilestoneCelebration';
import './index.css';
const base = { id:'preview', userId:'preview', description:'Frostwing is growing with you. Another step, together.', recap:{xp:164,activeDays:6,stats:[{label:'Quests',value:8},{label:'Rituals',value:6},{label:'Check-ins',value:3},{label:'Focus sessions',value:2}]} };
function Preview() {
 const [event,setEvent]=useState<any>(null);
 return <div style={{padding:28,color:'white',fontFamily:'sans-serif'}}><h1>Cosmiq milestone preview</h1><p>Local visual preview. No account progress is changed.</p>
 <div style={{display:'flex',gap:20,marginTop:24,flexWrap:'wrap'}}>
 <button onClick={()=>setEvent({...base,kind:'level',title:'Level 8',level:8,previousLevel:7,imageUrl:'/companion-presets/phoenix/t1_youth/normal/phoenix__t1_youth__normal__ice.png'})}>Preview level up</button>
 <button onClick={()=>setEvent({...base,kind:'level',title:'Level 13',level:13,previousLevel:12,unlockMessage:'New companion form ready: Awakened.',imageUrl:'/companion-presets/phoenix/t1_youth/normal/phoenix__t1_youth__normal__ice.png'})}>Preview evolution unlock</button>
 <button onClick={()=>setEvent({...base,kind:'campaign',title:'Read a little, every day',description:'An idea became a plan. A plan became small steps. And you saw it through.'})}>Preview campaign complete</button>
 </div>{event&&<MilestoneCelebrationView event={event} onClose={()=>setEvent(null)}/>}</div>
}
createRoot(document.getElementById('root')!).render(<Preview/>);
