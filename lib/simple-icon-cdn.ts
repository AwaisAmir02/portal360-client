/**
 * Simple Icons (https://simpleicons.org/) via jsDelivr npm CDN — pinned version for stable URLs.
 * License: CC0 / public domain per upstream package.
 */
export const SIMPLE_ICONS_VERSION = "11.14.0";

const base = `https://cdn.jsdelivr.net/npm/simple-icons@${SIMPLE_ICONS_VERSION}/icons`;

export function simpleIconUrl(slug: string): string {
  return `${base}/${slug}.svg`;
}
