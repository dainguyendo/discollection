import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

import { Release } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getReleaseArtist(release: Release): string {
  if (!release || !release.basic_information || !release.basic_information.artists) {
    return "Unknown Artist";
  }

  return release.basic_information.artists.map((artist) => artist.name).join(", ");
}

export function getReleaseLabel(release: Release): string {
  if (!release || !release.basic_information || !release.basic_information.labels) {
    return "Unknown Label";
  }

  return release.basic_information.labels
    .map((label) => `${label.name} (${label.catno})`)
    .join(", ");
}

/**
 * Prefix for running the CLI from the monorepo root. The production web view
 * pairs with the built CLI (`pnpm exec`); `next dev` pairs with the CLI's
 * source (`pnpm --filter discollection dev`). Both use the root database.
 */
const CLI_PREFIX =
  process.env.NODE_ENV === "development"
    ? "pnpm --filter discollection dev"
    : "pnpm exec discollection";

export function getReleaseOverrideCommand(releaseId: number, value: string): string {
  return `${CLI_PREFIX} release-override ${releaseId} ${JSON.stringify(value)}`;
}
