import {renderHook, waitFor} from '@testing-library/react';
import {QueryClient, QueryClientProvider} from '@tanstack/react-query';
import {describe,it,expect,vi} from 'vitest';
import type {ReactNode} from 'react';
import {useCompanionMoodSignal} from './useCompanionMoodSignal';
vi.mock('./useAuth',()=>({useAuth:()=>({user:{id:'cache-user'}})}));
vi.mock('./usePendingMentorMood',()=>({usePendingMentorMood:()=>null}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>{const chain={select:()=>chain,eq:()=>chain,order:()=>chain,limit:()=>chain,maybeSingle:async()=>({data:{mood:'good'},error:null})};return chain;}}}));
describe('check-in cache isolation',()=>{
 it('a mood-only refresh cannot erase a completed check-in or its reply',async()=>{
  const now=new Date(2026,9,27,12);
  const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const key=['morning-check-in','2026-10-27','cache-user'];
  const saved={id:'saved',mood:'good',completed_at:'2026-10-27T16:00:00Z',intention:'Focus',mentor_response:'Saved reply'};
  client.setQueryData(key,saved);client.setQueryData(['morning-check-in-latest','cache-user'],saved);
  const wrapper=({children}:{children:ReactNode})=><QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const {result}=renderHook(()=>useCompanionMoodSignal(now),{wrapper});
  await waitFor(()=>expect(result.current.todayMood).toBe('good'));
  await client.invalidateQueries({queryKey:['morning-check-in']});
  expect(client.getQueryData(key)).toEqual(saved);
  expect(client.getQueryData(['morning-check-in-latest','cache-user'])).toEqual(saved);
 });
});
