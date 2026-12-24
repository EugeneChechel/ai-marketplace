import { REPOSITORY } from "./repository.ts";

export const addMarketplaceCommand = `/plugin marketplace add ${REPOSITORY}`;

export function installCommand(plugin: string, marketplace: string): string {
  return `/plugin install ${plugin}@${marketplace}`;
}
