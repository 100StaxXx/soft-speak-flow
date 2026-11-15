import { describe, expect, it } from 'vitest';
import { arcArtPrompt } from '../../../supabase/functions/cosmiq-arc-art/artPrompt';
describe('seasonal cover prompts', () => {
 it('gives each season distinct artwork without baking labels into the image', () => {
  const prompts=['fall','winter','spring','summer'].map(arcArtPrompt);
  expect(new Set(prompts).size).toBe(4);
  expect(prompts[0]).toContain('autumn leaves'); expect(prompts[1]).toContain('auroras'); expect(prompts[2]).toContain('flowering'); expect(prompts[3]).toContain('turquoise sea');
  for(const prompt of prompts) expect(prompt).toContain('No text, no letters, no logos');
 });
 it('rejects unsupported seasons instead of passing arbitrary prompts to the provider', () => expect(() => arcArtPrompt('untrusted prompt')).toThrow());
});
