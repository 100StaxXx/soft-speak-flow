/** Enemy movement and shots are gentler without slowing player controls. */
export const ENERGY_ENEMY_TEMPO = 0.85;

/** Preserve the opening ramp, then keep accelerating at a gentler rate with no ceiling. */
export function astralFlightSpeed(startSpeed: number, increment: number, activeSeconds: number): number {
  const increase = Math.max(0, activeSeconds) * increment * 10;
  const openingRamp = Math.max(0, 100 - startSpeed);
  return startSpeed + Math.min(increase, openingRamp) + Math.max(0, increase - openingRamp) * 0.25;
}

/** Check the swept path so fast obstacles cannot jump past collision detection. */
export function crossesFlightPlayer(previousZ: number, nextZ: number): boolean {
  return previousZ <= 4 && nextZ > 4;
}
