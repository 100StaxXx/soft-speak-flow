import {renderHook,act} from '@testing-library/react';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {describe,it,expect,vi} from 'vitest';
const mocks=vi.hoisted(()=>({invoke:vi.fn(),rows:[{id:'earned',image_url:'saved.png'}]}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'owner'}})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:mocks.invoke},from:()=>({select:()=>({eq:()=>({order:async()=>({data:mocks.rows,error:null})})})})}}));
import {useCompanionPostcards,fetchCompanionPostcards} from './useCompanionPostcards';
describe('preserved postcard archive',()=>{
 it('keeps previously earned cards readable',async()=>{expect(await fetchCompanionPostcards('owner')).toEqual(mocks.rows);});
 it('does not generate a second story when a milestone is reached',async()=>{
  const queryClient=new QueryClient({defaultOptions:{queries:{retry:false}}});
  const {result}=renderHook(()=>useCompanionPostcards(),{wrapper:({children})=><QueryClientProvider client={queryClient}>{children}</QueryClientProvider>});
  await act(async()=>{await result.current.checkMilestoneForPostcard('m','e','c',{});await result.current.checkAndGeneratePostcard('e',100,75,'c',{});await result.current.generatePostcard.mutateAsync({companionId:'c',epicId:'e',milestonePercent:100,companionData:{}});});
  expect(mocks.invoke).not.toHaveBeenCalled();expect(result.current.postcardJustUnlocked).toBeNull();
 });
});
