import {fireEvent,render,screen} from '@testing-library/react';
import {describe,it,expect,vi} from 'vitest';
import {SerpentTouchControls} from './SerpentTouchControls';
describe('invisible full-playfield Snake controls',()=>{
 it('provides four triangular, keyboard-accessible directions without visible pad artwork',()=>{
  const change=vi.fn();render(<SerpentTouchControls onDirection={change} disabled={false}/>);
  for(const direction of ['up','right','down','left']){const button=screen.getByRole('button',{name:`Turn ${direction}`});expect(button.style.clipPath).toContain('polygon(');expect(button.textContent).toBe('');fireEvent.click(button);expect(change).toHaveBeenLastCalledWith(direction);}
 });
 it('accepts a tap once, lets swipes override the starting zone, and ignores cancelled or secondary touches',()=>{
  class TestPointer extends MouseEvent {pointerId:number;isPrimary:boolean;constructor(type:string,o:PointerEventInit={}){super(type,o);this.pointerId=o.pointerId??1;this.isPrimary=o.isPrimary??true;}}
  vi.stubGlobal('PointerEvent',TestPointer);
  try {
   const change=vi.fn();render(<SerpentTouchControls onDirection={change} disabled={false}/>);const top=screen.getByRole('button',{name:'Turn up'});
   fireEvent.pointerDown(top,{button:0,pointerId:1,clientX:100,clientY:100});fireEvent.pointerDown(top,{button:0,pointerId:2,isPrimary:false});fireEvent.pointerUp(top,{pointerId:2});fireEvent.pointerCancel(top,{pointerId:2});fireEvent.pointerUp(top,{pointerId:1,clientX:105,clientY:105});fireEvent.click(top,{detail:1});expect(change).toHaveBeenCalledTimes(1);expect(change).toHaveBeenLastCalledWith('up');
   fireEvent.pointerDown(top,{button:0,clientX:100,clientY:100});fireEvent.pointerUp(top,{clientX:170,clientY:105});expect(change).toHaveBeenLastCalledWith('right');
   fireEvent.pointerDown(top,{button:0,clientX:100,clientY:100});fireEvent.pointerCancel(top);fireEvent.pointerUp(top,{clientX:100,clientY:180});expect(change).toHaveBeenCalledTimes(2);
   fireEvent.pointerDown(top,{button:0,isPrimary:false,clientX:100,clientY:100});fireEvent.pointerUp(top,{clientX:100,clientY:180});expect(change).toHaveBeenCalledTimes(2);
  }finally{vi.unstubAllGlobals();}
 });
 it('blocks every direction during pause or countdown',()=>{
  const change=vi.fn();render(<SerpentTouchControls onDirection={change} disabled/>);
  for(const button of screen.getAllByRole('button')){expect(button).toBeDisabled();fireEvent.click(button);}expect(change).not.toHaveBeenCalled();
 });
});
