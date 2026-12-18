import { PriceRange, ProductSummary, StoreLocale } from './storefront.models';

export function formatEgp(amountMinor: number, locale: StoreLocale): string {
  return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG', {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amountMinor / 100);
}

export function formatRange(price: PriceRange, locale: StoreLocale): string {
  const start = formatEgp(price.minAmountMinor, locale);
  return price.minAmountMinor === price.maxAmountMinor
    ? start
    : (locale === 'ar' ? 'من ' : 'From ') + start;
}

// Cursors are opaque; replace repeat summaries in place while preserving order.
export function mergeCatalog(previous: ProductSummary[], next: ProductSummary[]): ProductSummary[] {
  return [...new Map([...previous, ...next].map((item) => [item.slug, item])).values()];
}
