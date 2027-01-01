import { ProductDetail, ProductMedia, ProductVariant } from './storefront.models';

// Variant media references must resolve to an approved image in the same model gallery.
// Use canonical model metadata and the variant's declared order, not a guessed colour.
export function assignedMedia(detail: ProductDetail | null | undefined, variant: ProductVariant | null | undefined): ProductMedia[] {
  if (!Array.isArray(detail?.media) || !Array.isArray(variant?.media)) return [];
  const byId = new Map(detail.media.map(image => [image.id,image]));
  const seen = new Set<string>();
  const images: ProductMedia[] = [];
  for (const reference of variant.media) {
    const image = byId.get(reference?.id);
    if (!image || image.path !== reference.path || seen.has(image.id)) continue;
    seen.add(image.id);
    images.push({...image,primary:images.length===0});
  }
  return images;
}
export function displayMedia(detail: ProductDetail | null | undefined, variant?: ProductVariant | null): ProductMedia[] {
  const images = assignedMedia(detail,variant);
  if (images.length) return images;
  const gallery = Array.isArray(detail?.media) ? detail.media : [];
  // A model-wide viewer (no SKU selected) can still browse all approved photos.
  if (!variant) return gallery;
  // Only genuinely shared photos are safe as a fallback for an unillustrated SKU.
  const assignedIds = new Set((detail?.variants ?? []).flatMap(sku =>
    assignedMedia(detail,sku).map(image => image.id),
  ));
  return gallery.filter(image => !assignedIds.has(image.id));
}
export function primaryMedia(images: ProductMedia[]): ProductMedia | undefined {
  return images.find(image => image.primary) ?? images[0];
}
