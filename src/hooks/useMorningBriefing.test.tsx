import {act,renderHook,waitFor} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {beforeEach,describe,it,expect,vi} from 'vitest';
import type {ReactNode} from 'react';
const mocks=vi.hoisted(()=>({select:vi.fn(),invoke:vi.fn(),user:'u',date:'2026-10-18'}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:mocks.user}})}));
vi.mock('@/hooks/useProfile',()=>({useProfile:()=>({profile:{timezone:'America/Los_Angeles'}})}));
vi.mock('@/utils/timezone',()=>({getEffectiveDailyDate:()=>mocks.date}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({select:()=>({eq:()=>({eq:()=>({maybeSingle:mocks.select})})})}),functions:{invoke:mocks.invoke}}}));
import {useMorningBriefing} from './useMorningBriefing';
const setup=()=>{const client=new QueryClient({defaultOptions:{queries:{retry:false}}});return {client,wrapper:({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>};};
beforeEach(()=>{vi.clearAllMocks();mocks.user='u';mocks.date='2026-10-18';mocks.select.mockResolvedValue({data:null,error:null});mocks.invoke.mockResolvedValue({data:{briefing:{id:'b',user_id:'u',briefing_date:mocks.date}},error:null});});
describe('briefing generation',()=>{
 it('returns an already saved briefing without invoking generation',async()=>{const row={id:'b',user_id:'u',briefing_date:mocks.date,content:'Saved'};mocks.select.mockResolvedValue({data:row,error:null});const {wrapper}=setup();const {result}=renderHook(()=>useMorningBriefing(),{wrapper});await waitFor(()=>expect(result.current.isLoading).toBe(false));await act(async()=>{expect(await result.current.generateBriefing.mutateAsync()).toEqual(row);});expect(mocks.invoke).not.toHaveBeenCalled();});
 it('shares one generation between separate mounted callers',async()=>{let resolve!:(x:unknown)=>void;mocks.invoke.mockImplementation(()=>new Promise(r=>{resolve=r;}));const {wrapper}=setup();const {result}=renderHook(()=>[useMorningBriefing(),useMorningBriefing()],{wrapper});await waitFor(()=>expect(result.current[0].isLoading).toBe(false));let a!:Promise<unknown>,b!:Promise<unknown>;act(()=>{a=result.current[0].generateBriefing.mutateAsync();b=result.current[1].generateBriefing.mutateAsync();});await waitFor(()=>expect(mocks.invoke).toHaveBeenCalledTimes(1));await act(async()=>{resolve({data:{briefing:{id:'b',user_id:'u',briefing_date:mocks.date}},error:null});await Promise.all([a,b]);});});
 it('does not automatically retry a failed paid request and permits a later manual retry',async()=>{mocks.invoke.mockResolvedValueOnce({data:null,error:new Error('limited')});const {wrapper}=setup();const {result}=renderHook(()=>useMorningBriefing(),{wrapper});await waitFor(()=>expect(result.current.isLoading).toBe(false));await act(async()=>{await expect(result.current.generateBriefing.mutateAsync()).rejects.toThrow('limited');});expect(mocks.invoke).toHaveBeenCalledTimes(1);await act(async()=>{await result.current.generateBriefing.mutateAsync();});expect(mocks.invoke).toHaveBeenCalledTimes(2);});
 it('refreshes the effective day after returning from the background',async()=>{const {wrapper,client}=setup();const {result}=renderHook(()=>useMorningBriefing(),{wrapper});await waitFor(()=>expect(result.current.isLoading).toBe(false));mocks.date='2026-10-19';act(()=>window.dispatchEvent(new Event('focus')));await waitFor(()=>expect(client.getQueryState(['morning-briefing','2026-10-19','u'])).toBeDefined());});
});
