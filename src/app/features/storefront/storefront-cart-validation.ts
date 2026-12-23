import { CartSnapshot, liveSnapshot, orderableQuantity, StoredCartLine } from './storefront-cart';
import { ProductDetail } from './storefront.models';
import { StoreError } from './storefront-api';

export type CatalogResult = { detail: ProductDetail } | { error: StoreError };
export type CartLineStatus = 'checking' | 'ready' | 'out_of_stock' | 'stock_limit' | 'unavailable' | 'unverified';

export interface CartLineView {
  line: StoredCartLine;
  status: CartLineStatus;
  current: CartSnapshot | null;
  priceChanged: boolean;
}

export function resolveCartLine(
  line: StoredCartLine,
  result: CatalogResult | undefined,
): CartLineView {
  const state = (status: CartLineStatus): CartLineView => ({
    line,
    status,
    current: null,
    priceChanged: false,
  });
  if (!result) return state('checking');
  if ('error' in result)
    return state(result.error === 'unavailable' ? 'unavailable' : 'unverified');
  if (!result.detail || result.detail.slug !== line.slug || !Array.isArray(result.detail.variants))
    return state('unverified');
  const variant = result.detail.variants.find((v) => v && v.productId === line.productId);
  if (!variant) return state('unavailable');
  const current = liveSnapshot(result.detail, variant);
  if (!current || (variant.availability !== 'in_stock' && variant.availability !== 'out_of_stock'))
    return state('unverified');
  const max = orderableQuantity(variant);
  if (max === null) return state('unverified');
  return {
    line,
    status: max === 0 ? 'out_of_stock' : line.quantity > max ? 'stock_limit' : 'ready',
    current,
    priceChanged:
      variant.availability === 'in_stock' &&
      line.snapshot !== null &&
      line.snapshot.unitPriceMinor !== current.unitPriceMinor,
  };
}
