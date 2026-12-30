import { InjectionToken } from '@angular/core';
import { ProductMedia, StoreLocale } from '../storefront/storefront.models';

export interface TurntableDefinition {
  /** The photographed variant, to avoid confusing different colors/models. */
  label: Record<StoreLocale, string>;
  /** Approved public media IDs in evenly spaced clockwise order, with no duplicated 360° endpoint. */
  ids: readonly string[];
}

// Add a product only after verifying ALL frames form a complete same-ball rotation.
// The existing catalog images are not a complete turntable; no artificial spin is registered.
export const TURNTABLES: Readonly<Record<string, TurntableDefinition>> = {};
export const TURNTABLE_CATALOG = new InjectionToken<Readonly<Record<string, TurntableDefinition>>>('Verified turntable catalog', {providedIn:'root',factory:()=>TURNTABLES});

export function resolveTurntable(
  media: readonly ProductMedia[], definition?: TurntableDefinition,
): ProductMedia[] | null {
  if (!definition || !definition.label.en.trim() || !definition.label.ar.trim()) return null;
  const ids = definition.ids;
  if (ids.length < 12 || ids.length > 72 || new Set(ids).size !== ids.length) return null;
  const byId = new Map(media.map(image => [image.id, image]));
  const frames = ids.map(id => byId.get(id));
  // Never substitute a different image or show an incomplete sequence as a 360° view.
  if (frames.some(frame => !frame)) return null;
  return frames as ProductMedia[];
}

export function wrappedFrame(index: number, delta: number, count: number): number {
  return count > 0 ? ((index + delta) % count + count) % count : 0;
}
