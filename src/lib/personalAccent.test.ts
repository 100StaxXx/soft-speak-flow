import { describe, expect, it } from 'vitest';
import { FAVORITE_COLORS } from '@/config/companionCatalog';
import { accentLuminance, getPersonalAccentStyle } from './personalAccent';

const channels = (value: string) => value.split(', ').map(n => Number(n)/255) as [number,number,number];
describe('personal interface color', () => {
  it.each(FAVORITE_COLORS)('keeps $label distinct with readable selected-control text', ({value}) => {
    const style=getPersonalAccentStyle(value);
    const lum=accentLuminance(channels(style['--primary-rgb']));
    const isWhite=style['--primary-foreground']==='0 0% 100%';
    expect(isWhite ? 1.05/(lum+.05) : (lum+.05)/.05).toBeGreaterThanOrEqual(4.5);
    expect((lum+.05)/.05).toBeGreaterThan(4.5);
    expect(style['--cosmiq-glow']).toBe(style['--primary']);
    expect(style['--ring']).toBe(style['--primary']);
  });
  it('preserves neutral legacy colors instead of introducing red or purple', () => {
    for(const color of ['#fff','#000','#808080']) {
      const [r,g,b]=channels(getPersonalAccentStyle(color)['--primary-rgb']);
      expect(r).toBe(g); expect(g).toBe(b);
    }
  });
  it('normalizes valid colors and safely falls back for missing or invalid choices', () => {
    expect(getPersonalAccentStyle(' 52B7FF ')).toEqual(getPersonalAccentStyle('#52b7ff'));
    expect(getPersonalAccentStyle(null)).toEqual(getPersonalAccentStyle('invalid'));
    expect(getPersonalAccentStyle('#52b7ff')['--primary']).not.toBe(getPersonalAccentStyle('#f5b942')['--primary']);
  });
});
