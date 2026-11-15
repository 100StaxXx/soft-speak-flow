import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CharacterClassSelection } from './features/storybook/CharacterClassSelection';
import type { CharacterClassId } from './shared/characterClass';
import './index.css';
function Preview() {
 const [selected,setSelected]=useState<CharacterClassId>();
 return <main className="dark min-h-screen bg-[#080c1b] px-6 py-8 text-white"><div className="mx-auto max-w-md">
 {selected ? <section className="space-y-5 p-8 text-center"><h1 className="font-display text-3xl">Your {selected} is ready for a face.</h1><p>Photo and character creation follow this step.</p><button className="rounded-full border px-5 py-3" onClick={()=>setSelected(undefined)}>Change class</button></section>
 : <CharacterClassSelection onBack={()=>{}} onChoose={async id=>setSelected(id)}/>}
 </div></main>;
}
createRoot(document.getElementById('root')!).render(<Preview/>);
