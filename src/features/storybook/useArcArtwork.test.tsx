import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useArcArtwork } from './useArcArtwork';
const mocks=vi.hoisted(()=>({single:vi.fn(),invoke:vi.fn()}));
vi.mock('@/hooks/useAuth',()=>({useAuth:()=>({user:{id:'user'}})}));
vi.mock('./useStorybook',()=>({useStoryImage:(path?:string)=>({data:path?`signed:${path}`:null,isLoading:false,isError:false})}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>{const q:any={select:()=>q,eq:()=>q,single:mocks.single};return q;},functions:{invoke:mocks.invoke}}}));
const arc={id:'fall',season_key:'north-2026-09-01',season:'fall' as const,title:'Fall Arc',summary:'',starts_on:'2026-09-01',ends_on:'2026-12-01'};
function setup(allow=true){const client=new QueryClient({defaultOptions:{queries:{retry:false}}});return renderHook(()=>useArcArtwork(arc,allow),{wrapper:({children}:any)=><QueryClientProvider client={client}>{children}</QueryClientProvider>});}
beforeEach(()=>{vi.clearAllMocks();mocks.single.mockResolvedValue({data:{cover_status:'idle',cover_image_path:null}});mocks.invoke.mockResolvedValue({data:{status:'ready',image_path:'user/arcs/fall/cover.png'}});});
describe('seasonal art cache',()=>{
 it('opening Journey before a story request spends nothing',()=>{setup(false);expect(mocks.single).not.toHaveBeenCalled();expect(mocks.invoke).not.toHaveBeenCalled();});
 it('uses the saved image without another generation request',async()=>{mocks.single.mockResolvedValue({data:{cover_status:'ready',cover_image_path:'cached.png'}});const view=setup();await waitFor(()=>expect(view.result.current.imageUrl).toBe('signed:cached.png'));expect(mocks.invoke).not.toHaveBeenCalled();});
 it('generates once for an uncached arc and keeps it across rerenders',async()=>{const view=setup();await waitFor(()=>expect(view.result.current.imageUrl).toBe('signed:user/arcs/fall/cover.png'));view.rerender();expect(mocks.invoke).toHaveBeenCalledTimes(1);expect(mocks.invoke.mock.calls[0][1].body).toEqual({arc_id:'fall'});});
 it('waits for another active cover job instead of duplicating it',async()=>{mocks.single.mockResolvedValue({data:{cover_status:'generating',cover_started_at:new Date().toISOString(),cover_image_path:null}});const view=setup();await waitFor(()=>expect(mocks.single).toHaveBeenCalled());expect(mocks.invoke).not.toHaveBeenCalled();expect(view.result.current.isLoading).toBe(true);view.unmount();});
 it('exposes a retry after failure without an automatic paid retry loop',async()=>{mocks.invoke.mockResolvedValueOnce({error:new Error('Unavailable')});const view=setup();await waitFor(()=>expect(view.result.current.isError).toBe(true));expect(mocks.invoke).toHaveBeenCalledTimes(1);await act(async()=>{await view.result.current.retry();});await waitFor(()=>expect(view.result.current.imageUrl).toBeTruthy());expect(mocks.invoke).toHaveBeenCalledTimes(2);});
});
