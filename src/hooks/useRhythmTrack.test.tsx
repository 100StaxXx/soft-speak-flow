import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useRhythmTrack } from './useRhythmTrack';
const auth=vi.hoisted(()=>({user:{id:'listener-a'}}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>auth}));
describe('bundled rhythm library',()=>{
 beforeEach(()=>{localStorage.clear();auth.user={id:'listener-a'};});
 it('loads offline and avoids repeating the last song after remount',async()=>{
  const first=renderHook(()=>useRhythmTrack());
  await act(async()=>{await first.result.current.fetchRandomTrack();});
  const id=first.result.current.track!.id;first.unmount();
  const next=renderHook(()=>useRhythmTrack());
  await act(async()=>{await next.result.current.fetchRandomTrack();});
  expect(next.result.current.track!.id).not.toBe(id);
  expect(next.result.current.track!.audio_url).toMatch(/^\/sounds\/rhythm\//);
 });
 it('replaces a vote and keeps music preferences within the signed-in account',async()=>{
  const {result,rerender}=renderHook(()=>useRhythmTrack());
  await act(async()=>{await result.current.fetchRandomTrack();});
  const id=result.current.track!.id;
  await act(async()=>{await result.current.rateTrack(id,'up');await result.current.rateTrack(id,'down');});
  expect(result.current.track).toMatchObject({upvotes:0,downvotes:1,score:-1});
  auth.user={id:'listener-b'};rerender();
  await act(async()=>{await result.current.fetchRandomTrack();});
  expect(result.current.userRating).toBeNull();
 });
});

it('does not repeat the last three rhythm songs across new sessions',async()=>{
 localStorage.clear();const recent:string[]=[];
 for(let n=0;n<21;n++) {
  const view=renderHook(()=>useRhythmTrack());
  await act(async()=>{await view.result.current.fetchRandomTrack();});
  const id=view.result.current.track!.id;expect(recent.slice(-3)).not.toContain(id);recent.push(id);view.unmount();
 }
});
