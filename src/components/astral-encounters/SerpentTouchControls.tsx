import {useRef} from 'react';
import type {SerpentDirection} from './serpentGeometry';
const zones:Record<SerpentDirection,string>={
  up:'polygon(0 0,100% 0,50% 50%)',right:'polygon(100% 0,100% 100%,50% 50%)',
  down:'polygon(0 100%,100% 100%,50% 50%)',left:'polygon(0 0,50% 50%,0 100%)',
};
/** Four invisible triangles fill the playfield, independent of the moving snake. */
export function SerpentTouchControls({onDirection,disabled}: {onDirection:(direction:SerpentDirection)=>void;disabled:boolean}) {
  const start=useRef<{id:number;x:number;y:number;direction:SerpentDirection}|null>(null);
  return <div className="absolute inset-0 z-20 touch-none" data-testid="serpent-touch-controls" role="group" aria-label="Snake direction controls">
    {(Object.entries(zones) as [SerpentDirection,string][]).map(([direction,clipPath])=><button key={direction} type="button" aria-label={`Turn ${direction}`} disabled={disabled}
      className="absolute inset-0 h-full w-full touch-none border-0 bg-transparent focus-visible:bg-cyan-300/15 focus-visible:outline-none" style={{clipPath}}
      onPointerDown={event=>{
        if(disabled||event.button!==0||event.isPrimary===false)return;
        start.current={id:event.pointerId,x:event.clientX,y:event.clientY,direction};
        event.currentTarget.setPointerCapture?.(event.pointerId);
      }}
      onPointerCancel={event=>{if(start.current?.id===event.pointerId)start.current=null;}}
      onPointerUp={event=>{
        const gesture=start.current;
        if(!gesture||gesture.id!==event.pointerId)return;
        start.current=null;
        if(disabled)return;
        const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
        const next=Math.hypot(dx,dy)>=24?(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up'):gesture.direction;
        onDirection(next);
      }}
      onClick={event=>{if(!disabled&&event.detail===0)onDirection(direction);}}
    />)}
  </div>;
}
