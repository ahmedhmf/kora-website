import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { computed, DestroyRef, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { CartLine, ProductDetail, ProductVariant, StoreLocale } from './storefront.models';
import { displayMedia, primaryMedia } from './storefront-variant-media';
import { mediaUrl } from './storefront-api';

export const CART_STORAGE_KEY = 'kora.store.cart.v1';
export const CART_MAX_LINES = 10;
export const CART_MAX_ITEMS = 20;
export const CART_MAX_AMOUNT_MINOR = 2147483647;
const validSlug = (slug: unknown): slug is string =>
  typeof slug === 'string' && slug.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);
const validId = (id: unknown): id is number =>
  typeof id === 'number' && Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
const validQuantity = (quantity: unknown): quantity is number =>
  typeof quantity === 'number' &&
  Number.isSafeInteger(quantity) &&
  quantity > 0 &&
  quantity <= CART_MAX_ITEMS;
export const validPrice = (amount: unknown): amount is number =>
  typeof amount === 'number' &&
  Number.isSafeInteger(amount) &&
  amount > 0 &&
  amount <= CART_MAX_AMOUNT_MINOR;

export function orderableQuantity(variant: ProductVariant): number | null {
  if (variant.availability === 'out_of_stock') return 0;
  const n = variant.maxOrderQuantity;
  return variant.availability === 'in_stock' && typeof n === 'number' && Number.isSafeInteger(n) && n > 0 && n <= CART_MAX_ITEMS ? n : null;
}

export interface CartSnapshot {
  locale: StoreLocale;
  name: string;
  size: string | null;
  color: string | null;
  unitPriceMinor: number;
  imagePath: string | null;
  imageAlt: string;
  maxOrderQuantity?: number;
}
export interface StoredCartLine extends CartLine {
  snapshot: CartSnapshot | null;
}
export type CartMutation = 'ok' | 'item-limit' | 'variant-limit' | 'stock-limit' | 'unavailable' | 'invalid';

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function boundedText(value: unknown, limit: number): string {
  return typeof value === 'string' ? value.slice(0, limit) : '';
}
function safeImagePath(value: unknown, slug: string): string | null {
  if (typeof value !== 'string' || !value.startsWith('/storefront/v1/products/' + slug + '/media/'))
    return null;
  try {
    mediaUrl('https://example.invalid/api', value);
    return value;
  } catch {
    return null;
  }
}
function normalizeSnapshot(value: unknown, slug: string): CartSnapshot | null {
  const snapshot = record(value);
  if (
    !snapshot ||
    (snapshot['locale'] !== 'en' && snapshot['locale'] !== 'ar') ||
    !validPrice(snapshot['unitPriceMinor'])
  )
    return null;
  return {
    locale: snapshot['locale'],
    name: boundedText(snapshot['name'], 200),
    size: boundedText(snapshot['size'], 120) || null,
    color: boundedText(snapshot['color'], 120) || null,
    unitPriceMinor: snapshot['unitPriceMinor'],
    imagePath: safeImagePath(snapshot['imagePath'], slug),
    imageAlt: boundedText(snapshot['imageAlt'], 300),
    ...(typeof snapshot['maxOrderQuantity'] === 'number' && Number.isInteger(snapshot['maxOrderQuantity']) && snapshot['maxOrderQuantity'] >= 0 && snapshot['maxOrderQuantity'] <= CART_MAX_ITEMS ? {maxOrderQuantity: snapshot['maxOrderQuantity']} : {}),
  };
}
export function liveSnapshot(detail: ProductDetail, variant: ProductVariant): CartSnapshot | null {
  if (
    !detail ||
    !validSlug(detail.slug) ||
    !validId(variant.productId) ||
    variant.price?.currency !== 'EGP' ||
    variant.price.minorUnitExponent !== 2 ||
    variant.price.taxInclusive !== true ||
    !validPrice(variant.price.amountMinor)
  )
    return null;
  const image = primaryMedia(displayMedia(detail,variant));
  return normalizeSnapshot(
    {
      locale: detail.locale,
      name: detail.name,
      size: variant.size,
      color: variant.color,
      unitPriceMinor: variant.price.amountMinor,
      imagePath: image?.path ?? null,
      imageAlt: image?.alt ?? '',
      maxOrderQuantity: orderableQuantity(variant),
    },
    detail.slug,
  );
}

// Storage is untrusted. Keep valid identifiers only, strip unknown fields and bound size/quantities.
export function restoreCart(raw: string | null): StoredCartLine[] {
  if (!raw || raw.length > 64_000) return [];
  let envelope: Record<string, unknown> | null;
  try {
    envelope = record(JSON.parse(raw));
  } catch {
    return [];
  }
  if (envelope?.['version'] !== 1 || !Array.isArray(envelope['lines'])) return [];
  const lines: StoredCartLine[] = [];
  let total = 0;
  for (const candidate of envelope['lines'].slice(0, 100)) {
    const row = record(candidate);
    if (
      !row ||
      !validSlug(row['slug']) ||
      !validId(row['productId']) ||
      !validQuantity(row['quantity'])
    )
      continue;
    const slug = row['slug'],
      productId = row['productId'];
    const existing = lines.find((line) => line.productId === productId);
    if (existing ? existing.slug !== slug : lines.length >= CART_MAX_LINES) continue;
    const quantity = Math.min(row['quantity'], CART_MAX_ITEMS - total);
    if (!quantity) break;
    if (existing) existing.quantity += quantity;
    else
      lines.push({ slug, productId, quantity, snapshot: normalizeSnapshot(row['snapshot'], slug) });
    total += quantity;
  }
  return lines;
}

@Injectable({ providedIn: 'root' })
export class StorefrontCart {
  private readonly doc = inject(DOCUMENT);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly current = signal<StoredCartLine[]>([]);
  private readonly saved = signal(true);
  readonly lines = this.current.asReadonly();
  readonly persistent = this.saved.asReadonly();
  readonly count = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));
  readonly identityKey = computed(() =>
    JSON.stringify(this.lines().map(({ slug, productId }) => [slug, productId])),
  );
  readonly quoteItems = computed<CartLine[]>(() =>
    this.lines().map(({ slug, productId, quantity }) => ({ slug, productId, quantity })),
  );

  constructor() {
    const win = this.browser ? this.doc.defaultView : null;
    if (!win) return;
    try {
      this.current.set(restoreCart(win.localStorage.getItem(CART_STORAGE_KEY)));
    } catch {
      this.saved.set(false);
    }
    const sync = (event: StorageEvent) => {
      if (event.key !== CART_STORAGE_KEY && event.key !== null) return;
      try {
        if (event.storageArea !== win.localStorage) return;
        this.current.set(restoreCart(event.key === null ? null : event.newValue));
        this.saved.set(true);
      } catch {
        this.saved.set(false);
      }
    };
    win.addEventListener('storage', sync);
    inject(DestroyRef).onDestroy(() => win.removeEventListener('storage', sync));
  }

  capacityFor(productId: number, stockLimit = CART_MAX_ITEMS): number {
    if (
      !this.lines().some((l) => l.productId === productId) &&
      this.lines().length >= CART_MAX_LINES
    )
      return 0;
    const existing = this.lines().find(l => l.productId === productId)?.quantity ?? 0;
    return Math.max(0, Math.min(CART_MAX_ITEMS - this.count(), stockLimit - existing));
  }

  add(detail: ProductDetail, productId: number, quantity: number): CartMutation {
    if (
      !validQuantity(quantity) ||
      !validId(productId) ||
      !detail ||
      !validSlug(detail.slug) ||
      !Array.isArray(detail.variants)
    )
      return 'invalid';
    const variant = detail.variants.find((v) => v.productId === productId);
    if (!variant || variant.availability !== 'in_stock') return 'unavailable';
    const snapshot = liveSnapshot(detail, variant);
    if (!snapshot) return 'invalid';
    const existing = this.lines().find((l) => l.productId === productId);
    const stockLimit = orderableQuantity(variant);
    if (stockLimit === null) return 'unavailable';
    if ((existing?.quantity ?? 0) + quantity > stockLimit) return 'stock-limit';
    if (!existing && this.lines().length >= CART_MAX_LINES) return 'variant-limit';
    if (this.count() + quantity > CART_MAX_ITEMS) return 'item-limit';
    const line: StoredCartLine = {
      slug: detail.slug,
      productId,
      quantity: (existing?.quantity ?? 0) + quantity,
      // Preserve the price last seen for this SKU so validation can surface any change.
      snapshot: {
        ...snapshot,
        unitPriceMinor: existing?.snapshot?.unitPriceMinor ?? snapshot.unitPriceMinor,
      },
    };
    this.commit(
      existing
        ? this.lines().map((l) => (l.productId === productId ? line : l))
        : [...this.lines(), line],
    );
    return 'ok';
  }

  addComponents(components: {slug:string;productId:number;quantity:number;snapshot:CartSnapshot}[]): CartMutation {
    if (!components.length || new Set(components.map(c=>c.productId)).size!==components.length) return 'invalid';
    const next = [...this.lines()];
    for (const c of components) {
      if (!validSlug(c.slug)||!validId(c.productId)||!validQuantity(c.quantity)) return 'invalid';
      const snapshot=normalizeSnapshot(c.snapshot,c.slug);
      if (!snapshot||snapshot.maxOrderQuantity===undefined) return 'unavailable';
      const index=next.findIndex(l=>l.productId===c.productId), old=next[index];
      if (old&&old.slug!==c.slug) return 'invalid';
      const quantity=(old?.quantity??0)+c.quantity;
      if(quantity>snapshot.maxOrderQuantity) return 'stock-limit';
      const line={slug:c.slug,productId:c.productId,quantity,snapshot:{...snapshot,unitPriceMinor:old?.snapshot?.unitPriceMinor??snapshot.unitPriceMinor}};
      if(index<0)next.push(line);else next[index]=line;
    }
    if(next.length>CART_MAX_LINES)return 'variant-limit';
    if(next.reduce((n,l)=>n+l.quantity,0)>CART_MAX_ITEMS)return 'item-limit';
    this.commit(next);return 'ok';
  }

  setQuantity(productId: number, quantity: number): CartMutation {
    const line = this.lines().find((l) => l.productId === productId);
    if (!line || !validQuantity(quantity)) return 'invalid';
    if (this.count() - line.quantity + quantity > CART_MAX_ITEMS) return 'item-limit';
    if (quantity > line.quantity && (line.snapshot?.maxOrderQuantity === undefined || quantity > line.snapshot.maxOrderQuantity)) return 'stock-limit';
    if (line.quantity !== quantity)
      this.commit(this.lines().map((l) => (l.productId === productId ? { ...l, quantity } : l)));
    return 'ok';
  }

  remove(productId: number): void {
    this.commit(this.lines().filter((line) => line.productId !== productId));
  }

  // Refresh localized public display metadata but preserve last-seen price until explicitly accepted.
  refreshSnapshots(
    updates: { slug: string; productId: number; snapshot: CartSnapshot }[],
    acceptPrices = false,
  ): void {
    const next = this.lines().map((line) => {
      const update = updates.find((u) => u.productId === line.productId && u.slug === line.slug);
      if (!update) return line;
      const snapshot = normalizeSnapshot(update.snapshot, line.slug);
      if (!snapshot) return line;
      return {
        ...line,
        snapshot: {
          ...snapshot,
          unitPriceMinor: acceptPrices
            ? snapshot.unitPriceMinor
            : (line.snapshot?.unitPriceMinor ?? snapshot.unitPriceMinor),
        },
      };
    });
    this.commit(next);
  }

  // Remove only quantities covered by a confirmed order; preserve additions made in another tab.
  consume(items: CartLine[]): void {
    this.commit(
      this.lines().flatMap((line) => {
        const bought = items.find(
          (item) => item.productId === line.productId && item.slug === line.slug,
        );
        const quantity = line.quantity - (bought?.quantity ?? 0);
        return quantity > 0 ? [{ ...line, quantity }] : [];
      }),
    );
  }

  restoreSaved(items: CartLine[]): boolean {
    if (!Array.isArray(items) || !items.length || items.length > CART_MAX_LINES) return false;
    const clean = restoreCart(JSON.stringify({version:1,lines:items.map(({slug,productId,quantity})=>({slug,productId,quantity}))}));
    if (clean.length !== items.length || clean.some((line,i)=>line.quantity!==items[i].quantity || line.productId!==items[i].productId || line.slug!==items[i].slug)) return false;
    this.commit(clean);
    return true;
  }
  private commit(lines: StoredCartLine[]): void {
    if (JSON.stringify(lines) === JSON.stringify(this.lines())) return;
    this.current.set(lines);
    if (!this.browser || !this.doc.defaultView) return;
    try {
      this.doc.defaultView.localStorage.setItem(
        CART_STORAGE_KEY,
        JSON.stringify({ version: 1, lines }),
      );
      this.saved.set(true);
    } catch {
      this.saved.set(false);
    }
  }
}
