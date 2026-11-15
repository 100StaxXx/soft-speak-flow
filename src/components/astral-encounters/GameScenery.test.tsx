import { StrictMode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ARCADE_SCENES, GameScenery } from './GameScenery';
import { readMediaHistory } from '@/utils/arcadeMediaRotation';
beforeEach(()=>localStorage.clear());afterEach(cleanup);
it('uses all eight backgrounds before repeating across games and replays',()=>{
 const ids:string[]=[];
 for(let n=0;n<24;n++) {
  const view=render(<StrictMode><GameScenery game={n%2?'soul_serpent':'galactic_match'}/></StrictMode>);
  const id=view.container.firstElementChild!.getAttribute('data-scene')!;
  expect(ids.slice(-7)).not.toContain(id);ids.push(id);view.unmount();
 }
 expect(new Set(ids).size).toBe(ARCADE_SCENES.length);
});
it('score rerenders, pause and previews do not consume scenery rotation',()=>{
 const preview=render(<GameScenery game="word_rush" miniature/>);preview.unmount();
 expect(readMediaHistory('cosmiq:arcade-scenes:v1')).toEqual([]);
 const view=render(<GameScenery game="soul_serpent"/>);
 const first=view.container.querySelector('img')!.src;
 for(let n=0;n<10;n++) view.rerender(<GameScenery game="soul_serpent" paused={n%2===0}/>);
 expect(view.container.querySelector('img')!.src).toBe(first);
 expect(readMediaHistory('cosmiq:arcade-scenes:v1')).toHaveLength(1);
 expect(view.container.firstElementChild).toHaveAttribute('aria-hidden','true');
});
