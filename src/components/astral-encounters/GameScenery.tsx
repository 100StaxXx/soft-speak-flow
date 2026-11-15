import { memo, useEffect, useState } from 'react';
import type { ActiveGame } from './GameSession';
import { chooseUnplayedMedia, readMediaHistory, rememberMedia } from '@/utils/arcadeMediaRotation';
import galaxy from '@/assets/arcade/galaxy.webp';
import aurora from '@/assets/arcade/aurora.webp';
import horizon from '@/assets/arcade/horizon.webp';
import nebula from '@/assets/arcade/nebula.webp';
import crystal from '@/assets/arcade/crystal-moon.webp';
import solar from '@/assets/arcade/solar-garden.webp';
import tidal from '@/assets/arcade/tidal-cosmos.webp';
import rift from '@/assets/arcade/amethyst-rift.webp';

export const ARCADE_SCENES = [
  {id:'galaxy', image:galaxy, motion:'drift'},
  {id:'aurora', image:aurora, motion:'tide'},
  {id:'horizon', image:horizon, motion:'rise'},
  {id:'nebula', image:nebula, motion:'drift'},
  {id:'crystal-moon', image:crystal, motion:'rise'},
  {id:'solar-garden', image:solar, motion:'tide'},
  {id:'tidal-cosmos', image:tidal, motion:'tide'},
  {id:'amethyst-rift', image:rift, motion:'drift'},
] as const;
const HISTORY_KEY = 'cosmiq:arcade-scenes:v1';
const PREVIEWS: Record<ActiveGame, number> = {word_rush:2,word_connect:0,number_merge:4,energy_beam:3,tap_sequence:7,orb_match:1,galactic_match:4,astral_frequency:6,eclipse_timing:5,starfall_dodge:3,soul_serpent:6};

/** Bundled scenes rotate once per round, never during a score update or phone rotation. */
export const GameScenery = memo(function GameScenery({ game, miniature = false, paused = false }: { game: ActiveGame; miniature?: boolean; paused?: boolean }) {
  const [sceneId] = useState(() => miniature ? ARCADE_SCENES[PREVIEWS[game]].id : chooseUnplayedMedia(ARCADE_SCENES.map(scene=>scene.id),readMediaHistory(HISTORY_KEY)));
  const scene = ARCADE_SCENES.find(item=>item.id===sceneId) ?? ARCADE_SCENES[0];
  useEffect(() => { if (!miniature) rememberMedia(HISTORY_KEY, scene.id); }, [miniature,scene.id]);
  return (
    <div className={`cosmiq-game-scenery ${miniature ? 'scenery-miniature' : ''}`} data-scene={scene.id} data-motion={scene.motion} data-paused={paused} aria-hidden="true">
      <img className="scenery-artwork" src={scene.image} alt="" draggable={false} decoding="async" loading={miniature ? 'lazy' : 'eager'} />
      <div className="scenery-atmosphere scenery-breath" />
      {!miniature && <div className="scenery-stardust" />}
    </div>
  );
});
