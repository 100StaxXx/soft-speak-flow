const scenes = {
  fall: 'Golden and copper maple forests, drifting luminous autumn leaves, an ancient stone gateway and a winding amber path beneath deep violet nebula skies. Rich harvest light, small floating islands and distant starlit mountains.',
  winter: 'Crystalline snowy forests, silver-blue frost, a warm lantern path and an ancient gateway beneath violet-green auroras. Distant celestial mountains, quiet wonder and warm golden highlights.',
  spring: 'Luminous flowering trees, fresh emerald valleys, a winding path over sparkling streams and an ancient gateway beneath lavender star clouds. Floating petals, new life and soft golden sunrise.',
  summer: 'Lush emerald cliffs, warm golden grass, a winding path to an ancient gateway above a turquoise sea beneath violet constellations. Firefly lights, bright sunsets and a sense of discovery.',
} as const;
export function arcArtPrompt(season: string) {
  if (!(season in scenes)) throw new Error('Unknown season');
  return `Create original premium cosmic fantasy adventure key art for a personal seasonal story. ${scenes[season as keyof typeof scenes]} Painterly early-console RPG cover atmosphere with modern cinematic detail, depth, volumetric light, sophisticated warm gold and COSMIQ purple palette. Landscape composition 3:2, focal landscape and glowing gateway in the upper two thirds, quiet dark foreground at bottom for interface text added later. This should feel like entering an unforgettable new chapter. No text, no letters, no logos, no interface, no humans or animals. Beautiful environmental art, not a diagram or a book mockup.`;
}
