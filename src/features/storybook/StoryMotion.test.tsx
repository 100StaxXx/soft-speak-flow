import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const state=vi.hoisted(()=>({reduced:false}));
vi.mock('@/hooks/useMotionProfile',()=>({useMotionProfile:()=>({profile:state.reduced?'reduced':'enhanced',signals:{isLowPowerMode:false,isBackgrounded:false}})}));
import { StoryBookCover } from './StoryMotion';
beforeEach(()=>{state.reduced=false;vi.useFakeTimers();vi.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();vi.spyOn(HTMLMediaElement.prototype,'pause').mockImplementation(()=>{});});
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.useRealTimers();});
describe('shared book opening',()=>{
 it('plays the cached clip then opens once, without generating media',()=>{
  const open=vi.fn();render(<StoryBookCover title="A new night" onOpen={open}/>);
  fireEvent.click(screen.getByRole('button',{name:'Open your book: A new night'}));
  const video=screen.getByLabelText('A magical hardcover book opening');
  expect(video).toHaveAttribute('src','/storybook-motion/book-opening-alpha-v3.mov');expect(open).not.toHaveBeenCalled();
  fireEvent.ended(video);fireEvent.ended(video);expect(open).toHaveBeenCalledTimes(1);
 });
 it('can skip immediately and bypasses the movie with reduced motion',()=>{
  const open=vi.fn();const view=render(<StoryBookCover title="Book" onOpen={open}/>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));fireEvent.click(screen.getByRole('button',{name:'Skip opening'}));expect(open).toHaveBeenCalledTimes(1);
  view.unmount();state.reduced=true;render(<StoryBookCover title="Book" onOpen={open}/>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));expect(open).toHaveBeenCalledTimes(2);expect(screen.queryByLabelText('A magical hardcover book opening')).toBeNull();
 });
 it('never blocks reading on decode failure or a stalled movie',()=>{
  const open=vi.fn();const view=render(<StoryBookCover title="Book" onOpen={open}/>);
  fireEvent.click(screen.getByRole('button',{name:/Open your book/}));fireEvent.error(screen.getByLabelText('A magical hardcover book opening'));
  expect(screen.getByLabelText('A magical hardcover book opening')).toHaveAttribute('src','/storybook-motion/book-opening-alpha-v3.webm');
  fireEvent.error(screen.getByLabelText('A magical hardcover book opening'));expect(open).toHaveBeenCalledTimes(1);
  view.unmount();render(<StoryBookCover title="Book" onOpen={open}/>);fireEvent.click(screen.getByRole('button',{name:/Open your book/}));act(()=>vi.advanceTimersByTime(10000));expect(open).toHaveBeenCalledTimes(2);
 });
});
