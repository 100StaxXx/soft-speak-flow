import { act,renderHook,waitFor } from '@testing-library/react';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { beforeEach,describe,it,expect,vi } from 'vitest';
import type { ReactNode } from 'react';
const mocks=vi.hoisted(()=>({select:vi.fn(),rpc:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({select:()=>({eq:()=>({eq:mocks.select})})}),rpc:mocks.rpc}}));
import {useStoryReading,loadLocalReading,mergeReading,type StoryReading} from './useStoryReading';
const row:StoryReading={user_id:'u',companion_id:'c',source_type:'story',source_id:'s',position:0.4,finished_at:null,last_opened_at:'2026-10-18T12:00:00Z'};
const setup=()=>{const client=new QueryClient({defaultOptions:{queries:{retry:false}}});return {client,wrapper:({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>};};
beforeEach(()=>{localStorage.clear();vi.clearAllMocks();mocks.select.mockResolvedValue({data:[],error:null});mocks.rpc.mockResolvedValue({data:null,error:new Error('offline')});Object.defineProperty(navigator,'onLine',{value:true,configurable:true});});
describe('private reading progress',()=>{
 it('isolates saved positions by account and companion',()=>{localStorage.setItem('cosmiq:reading:u:c',JSON.stringify([row,{...row,user_id:'other'}]));expect(loadLocalReading('u','c')).toEqual([row]);expect(loadLocalReading('other','c')).toEqual([]);expect(loadLocalReading('u','different')).toEqual([]);});
 it('keeps the newest pending position while retaining completion from another device',()=>{expect(mergeReading([{...row,finished_at:'2026-10-18T11:00:00Z'}],[{...row,position:0.8,pending:true,last_opened_at:'2026-10-18T13:00:00Z'}])[0]).toMatchObject({position:0.8,finished_at:'2026-10-18T11:00:00Z',pending:true});});
 it('persists a failed write locally, then syncs on reconnect',async()=>{const {wrapper}=setup();const {result}=renderHook(()=>useStoryReading('c','u'),{wrapper});await waitFor(()=>expect(result.current.isLoading).toBe(false));await act(async()=>result.current.save('story','s',0.7));expect(loadLocalReading('u','c')[0]).toMatchObject({position:0.7,pending:true});mocks.rpc.mockImplementation(async(_name,args)=>({data:{...row,position:args.p_position},error:null}));await act(async()=>window.dispatchEvent(new Event('online')));await waitFor(()=>expect(loadLocalReading('u','c')[0].pending).toBe(false));});
 it('finishing is explicit and is not undone when rereading',async()=>{const {wrapper}=setup();const {result}=renderHook(()=>useStoryReading('c','u'),{wrapper});await waitFor(()=>expect(result.current.isLoading).toBe(false));await act(async()=>result.current.save('story','s',1));await waitFor(()=>expect(result.current.data[0]?.finished_at).toBeNull());await act(async()=>result.current.save('story','s',1,true));await act(async()=>result.current.save('story','s',0.2));await waitFor(()=>expect(result.current.data[0]?.finished_at).toBeTruthy());});
 it('serializes writes and does not let an older response replace a newer position',async()=>{
  let resolve!:(x:unknown)=>void;
  mocks.rpc.mockImplementationOnce(()=>new Promise(r=>{resolve=r;}));
  const {wrapper,client}=setup();const {result}=renderHook(()=>useStoryReading('c','u'),{wrapper});
  await waitFor(()=>expect(result.current.isLoading).toBe(false));
  let first!:Promise<void>,second!:Promise<void>;
  act(()=>{first=result.current.save('story','s',0.2);second=result.current.save('story','s',0.8);});
  await waitFor(()=>expect(mocks.rpc).toHaveBeenCalledTimes(1));
  expect(client.getQueryData<StoryReading[]>(['cosmiq-story-reading','u','c'])?.[0].position).toBe(0.8);
  await act(async()=>{resolve({data:{...row,position:0.2},error:null});await first;await second;});
  await waitFor(()=>expect(result.current.data[0]?.position).toBe(0.8));
  expect(mocks.rpc).toHaveBeenLastCalledWith('save_cosmiq_story_reading',expect.objectContaining({p_position:0.8}));
 });
});
