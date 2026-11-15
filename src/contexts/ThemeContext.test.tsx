import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemeProvider } from './ThemeContext';
import { getPersonalAccentStyle } from '@/lib/personalAccent';
const mocks=vi.hoisted(()=>({load:vi.fn()}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{from:()=>({select:()=>({eq:()=>({maybeSingle:mocks.load})})})}}));
afterEach(()=>{cleanup();vi.restoreAllMocks();});
const primary=()=>document.documentElement.style.getPropertyValue('--primary');
it('updates saved color immediately and clears the previous account color',()=>{
 const view=render(<ThemeProvider favoriteColor="#52b7ff"><div>App</div></ThemeProvider>);
 expect(primary()).toBe(getPersonalAccentStyle('#52b7ff')['--primary']);
 view.rerender(<ThemeProvider favoriteColor="#f5b942"><div>App</div></ThemeProvider>);
 expect(primary()).toBe(getPersonalAccentStyle('#f5b942')['--primary']);
 view.rerender(<ThemeProvider favoriteColor={null}><div>Signed out</div></ThemeProvider>);
 expect(primary()).toBe(getPersonalAccentStyle(null)['--primary']);
 view.unmount();expect(document.documentElement.style.getPropertyValue('--personal-primary')).toBe('');
});
it('does not let a late mentor theme overwrite the selected color or its foreground',async()=>{
 let resolve!: (value: unknown)=>void;
 mocks.load.mockReturnValue(new Promise(r=>{resolve=r;}));
 const view=render(<ThemeProvider mentorId="guide" favoriteColor="#52b7ff"><div>App</div></ThemeProvider>);
 view.rerender(<ThemeProvider mentorId="guide" favoriteColor="#ffffff"><div>App</div></ThemeProvider>);
 await act(async()=>resolve({data:{theme_config:{primary:'270 70% 50%',accent:'270 80% 65%',foreground:'0 0% 100%',background:'0 0% 7%',card:'240 6% 15%',secondary:'240 6% 20%',border_radius:'1rem',glow_effect:true}}}));
 const expected=getPersonalAccentStyle('#ffffff');
 expect(primary()).toBe(expected['--primary']);
 expect(document.documentElement.style.getPropertyValue('--primary-foreground')).toBe('0 0% 0%');
 expect(document.documentElement.style.getPropertyValue('--cosmiq-glow')).toBe(expected['--primary']);
});
