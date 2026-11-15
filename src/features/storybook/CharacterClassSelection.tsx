import { useEffect, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CHARACTER_CLASSES, getCharacterClass, type CharacterClassId } from '@/shared/characterClass';

import warriorMaleArt from '@/assets/classes/warrior-male.jpg';
import mageMaleArt from '@/assets/classes/mage-male.jpg';
import rogueMaleArt from '@/assets/classes/rogue-male.jpg';
import clericMaleArt from '@/assets/classes/cleric-male.jpg';

import warriorArt from '@/assets/classes/warrior.jpg';
import mageArt from '@/assets/classes/mage.jpg';
import rogueArt from '@/assets/classes/rogue.jpg';
import clericArt from '@/assets/classes/cleric.jpg';
const femaleClassArt = { warrior: warriorArt, mage: mageArt, rogue: rogueArt, cleric: clericArt };
const maleClassArt = { warrior: warriorMaleArt, mage: mageMaleArt, rogue: rogueMaleArt, cleric: clericMaleArt };
export function CharacterClassSelection({ initialClass, onChoose, onBack }: {
  initialClass?: CharacterClassId;
  onChoose: (id: CharacterClassId) => Promise<void>;
  onBack: () => void;
}) {
  const [artwork, setArtwork] = useState<'female' | 'male'>('female');
  const classArt = artwork === 'male' ? maleClassArt : femaleClassArt;
  const [expanded, setExpanded] = useState<CharacterClassId | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const cards = useRef<Partial<Record<CharacterClassId, HTMLButtonElement | null>>>({});
  const selected = getCharacterClass(expanded);
  useEffect(() => { if (expanded) heading.current?.focus(); }, [expanded]);
  function collapse() {
    const previous = expanded; setExpanded(null); setError('');
    requestAnimationFrame(() => { if (previous) cards.current[previous]?.focus(); });
  }
  async function choose(id: CharacterClassId) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    try { await onChoose(id); }
    catch { setError('Your choice could not be saved. Please try again.'); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="space-y-5 text-left" aria-label="Choose your class">
    <div className="flex items-center justify-between gap-3">
    <Button variant="ghost" className="gap-2 text-amber-100" disabled={busy} onClick={selected ? collapse : onBack}>
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{selected ? 'All classes' : 'Change companion'}
    </Button>
    <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 rounded-full border border-white/15 text-amber-100"
      disabled={busy} aria-label={artwork === 'female' ? 'Show male class artwork' : 'Show female class artwork'}
      title={artwork === 'female' ? 'Show men' : 'Show women'}
      onClick={() => setArtwork(value => value === 'female' ? 'male' : 'female')}>
      <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {artwork === 'female' ? <><circle cx="9" cy="15" r="6" /><path d="m13.3 10.7 7.2-7.2M15 3.5h5.5V9" /></> : <><circle cx="12" cy="8" r="6" /><path d="M12 14v8m-4-4h8" /></>}
      </svg>
    </Button>
    </div>
    <span className="sr-only" role="status">{artwork === 'male' ? 'Showing male class artwork' : 'Showing female class artwork'}</span>
    {selected ? <div className={`overflow-hidden rounded-[2rem] border border-white/15 bg-gradient-to-b ${selected.gradient} p-6 text-center shadow-2xl sm:p-8`}>
      <img src={classArt[selected.id]} alt="" className="mx-auto h-56 w-full rounded-2xl object-contain" />
      <h2 ref={heading} tabIndex={-1} className="mt-5 font-display text-4xl text-amber-50 outline-none">{selected.name}</h2>
      <p className="mt-2 text-xs text-white/60">{selected.traits}</p>
      <p className="mx-auto mt-5 max-w-xs text-base leading-relaxed text-white/85">{selected.description}</p>
      <p className="mb-3 mt-7 text-xs uppercase tracking-widest text-white/50">Possible paths</p>
      <div className="flex flex-wrap justify-center gap-2">{selected.specializations.map(name => <span key={name} className="rounded-full border border-white/15 bg-white/5 px-3 py-2 text-sm text-amber-50">{name}</span>)}</div>
      <Button disabled={busy} onClick={() => void choose(selected.id)} className="mt-8 min-h-12 w-full rounded-full bg-gradient-to-r from-[#d6b76c] to-[#f5e5b5] text-slate-950 hover:brightness-110">{busy ? 'Saving…' : `Choose ${selected.name}`}</Button>
    </div> : <>
      <h2 className="text-center font-display text-3xl leading-tight text-amber-100">How do you see yourself?</h2>
      <div className="grid grid-cols-2 gap-3 sm:gap-4">{CHARACTER_CLASSES.map(item => <button key={item.id} ref={node => { cards.current[item.id] = node; }}
        type="button" aria-label={item.name} aria-expanded={false} onClick={() => setExpanded(item.id)}
        className={`relative flex aspect-[4/5] min-h-48 flex-col items-center justify-end overflow-hidden rounded-3xl border bg-gradient-to-b ${item.gradient} p-0 text-center shadow-lg transition-colors hover:border-amber-100/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-100 ${initialClass === item.id ? 'border-amber-100/70' : 'border-white/15'}`}>
        <img src={classArt[item.id]} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent" />
        <span className="relative pb-5 pt-4 font-display text-2xl text-amber-50">{item.name}</span>
        {initialClass === item.id && <span className="absolute right-2 top-2 rounded-full bg-slate-950/80 px-2 py-1 text-xs text-amber-100">Selected</span>}
      </button>)}</div>
    </>}
    {error && <p role="alert" className="text-center text-sm text-destructive">{error}</p>}
  </section>;
}
