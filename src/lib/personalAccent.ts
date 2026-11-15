import { normalizeCompanionFrostedColor } from './companionFrostedTheme';

type RGB = [number, number, number];
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n));
function rgbToHsl([r, g, b]: RGB): [number, number, number] {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), delta = max - min;
  const l = (max + min) / 2;
  let h = 0;
  if (delta) {
    h = max === r ? (g - b) / delta % 6 : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4;
    h = (h * 60 + 360) % 360;
  }
  return [h, delta ? delta / (1 - Math.abs(2 * l - 1)) * 100 : 0, l * 100];
}
function rgb(h: number, s: number, l: number): RGB {
  s /= 100; l /= 100;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(h / 60 % 2 - 1)), m = l - c / 2;
  const channels = h < 60 ? [c,x,0] : h < 120 ? [x,c,0] : h < 180 ? [0,c,x] : h < 240 ? [0,x,c] : h < 300 ? [x,0,c] : [c,0,x];
  return channels.map(n => n + m) as RGB;
}
export function accentLuminance(channels: RGB): number {
  const linear = channels.map(n => n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4);
  return linear[0] * .2126 + linear[1] * .7152 + linear[2] * .0722;
}
const hsl = (h: number, s: number, l: number) => `${h.toFixed(2)} ${s.toFixed(2)}% ${l.toFixed(2)}%`;
const ink = (channels: RGB) => accentLuminance(channels) > .179 ? '0 0% 0%' : '0 0% 100%';

/** Shared interface accents follow the saved onboarding color, including neutral legacy choices. */
export function getPersonalAccentStyle(color?: string | null): Record<string, string> {
  const normalized = normalizeCompanionFrostedColor(color) ?? '#9b6bff';
  const channels = [1,3,5].map(i => parseInt(normalized.slice(i, i+2),16) / 255) as RGB;
  const [h,s,originalL] = rgbToHsl(channels);
  // Lift very dark choices enough to remain visible on the app's dark surfaces.
  let l = clamp(originalL, 45, 94);
  while (accentLuminance(rgb(h,s,l)) < .19 && l < 94) l += 1;
  const fill = hsl(h,s,l), foreground = ink(rgb(h,s,l));
  let lightL = Math.min(originalL, 40);
  while (accentLuminance(rgb(h,s,lightL)) > .18 && lightL > 10) lightL -= 1;
  const light = hsl(h,s,lightL);
  const glow = hsl(h,s,Math.min(l+8,96));
  const rgbText = rgb(h,s,l).map(n => Math.round(n*255)).join(', ');
  return {
    '--personal-primary': fill, '--personal-primary-foreground': foreground,
    '--personal-primary-light': light, '--personal-primary-light-foreground': ink(rgb(h,s,lightL)),
    '--personal-glow': glow, '--personal-primary-rgb': rgbText,
    '--primary': fill, '--primary-foreground': foreground, '--primary-rgb': rgbText,
    '--ring': fill, '--accent': fill, '--accent-foreground': foreground,
    '--royal-purple': fill, '--deep-purple': hsl(h,s,28), '--accent-purple': fill,
    '--electric-purple': glow, '--neon-glow': glow, '--cosmiq-glow': fill,
    '--shadow-glow': `0 0 24px hsl(${fill} / .35)`,
    '--shadow-glow-lg': `0 0 40px hsl(${fill} / .4)`,
    '--shadow-neon': `0 0 30px hsl(${glow} / .4)`,
  };
}
