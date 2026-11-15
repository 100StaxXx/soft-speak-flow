import { coerceCompanionElementId } from './companionCatalog';

// Public generation originals remain reachable by the cinema worker even before
// a mobile bundle's matching optimized artwork is published on the web host.
const EGG_GENERATION_SOURCES = {
  "fire": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223653_37b1b7eb-2268-4aea-8898-75f2371e2a28.png",
  "ice": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223653_bac31698-375b-4668-88a5-5529924551d1.png",
  "storm": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223652_cda3356a-b246-46f3-b55c-52263570257c.png",
  "nature": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223653_e77d5016-584b-4d02-baa4-d338443c263a.png",
  "void": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223653_34b3967a-1c6c-420e-aa36-b7d83fb58945.png",
  "light": "https://d8j0ntlcm91z4.cloudfront.net/user_3DsYAMmqeGYdx9EMgwOIY6BjH7q/hf_20261029_223653_3dbdafff-95ee-4d7d-81ee-d9c664a0aa8d.png"
} as const;
export const getUniversalEggGenerationUrl = (element: string): string =>
  EGG_GENERATION_SOURCES[coerceCompanionElementId(element)];
