import { expect, it } from 'vitest';
import { episodeOutfitDescription, isEpisodeOutfit, type EpisodeOutfit } from './episodeOutfit';
const outfit:EpisodeOutfit={version:1,character_class:'warrior',arc_id:'arc',season:'winter',new_arc:false,tier:1,class_level:1};
it('keeps the starting clothes while progressively improving each claimed form',()=>{
 const descriptions=new Set<string>();
 for(let tier=0;tier<=7;tier++){
  const value={...outfit,tier:tier as EpisodeOutfit['tier']};
  expect(isEpisodeOutfit(value)).toBe(true);
  const text=episodeOutfitDescription(value,'Blue armor and a brown cloak');
  expect(text).toContain('Blue armor');descriptions.add(text);
 }
 expect(descriptions.size).toBe(8);
});
it('gives each seasonal arc a different class outfit while upgrades remain frozen',()=>{
 const descriptions=new Set(['winter','spring','summer','fall'].map(season=>episodeOutfitDescription({...outfit,new_arc:true,season:season as EpisodeOutfit['season']},'Old clothes')));
 expect(descriptions.size).toBe(4);
 for(const text of descriptions){expect(text).toContain('fantasy armor');expect(text).toContain('polished clasp');}
 expect(isEpisodeOutfit({...outfit,class_level:61})).toBe(false);
});
