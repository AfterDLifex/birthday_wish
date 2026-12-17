import type { WorldDefinition } from './world.models';
import { valleyGardenWorld } from './valley-garden.world';

/**
 * Every explorable "real life" world lives here.
 * To add a new one: create a WorldDefinition (see valley-garden.world.ts)
 * and append it to this list — the shell picker picks it up automatically.
 */
export const WORLDS: WorldDefinition[] = [valleyGardenWorld];

export function getWorld(id: string): WorldDefinition | undefined {
  return WORLDS.find((w) => w.id === id);
}
