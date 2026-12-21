import { InjectionToken } from '@angular/core';
import { CatalogQuery, ProductSummary, ProductDetail, StoreLocale, CatalogPage } from './storefront.models';

export interface StorefrontSnapshot {
  source: 'empty' | 'fixture' | 'live';
  en: { items: ProductSummary[]; products: ProductDetail[] };
  ar: { items: ProductSummary[]; products: ProductDetail[] };
}
export const STOREFRONT_PRERENDER = new InjectionToken<StorefrontSnapshot>('Server-only public catalog snapshot');
export function snapshotPage(snapshot: StorefrontSnapshot, query: CatalogQuery): CatalogPage {
  return { market: 'EG', locale: query.locale, items: snapshot[query.locale].items.filter(
    item => (!query.category || item.category === query.category) && (query.featured === undefined || item.featured === query.featured)
  ), nextCursor: null };
}
export function snapshotProduct(snapshot: StorefrontSnapshot, locale: StoreLocale, slug: string) {
  return snapshot[locale].products.find(p => p.slug === slug);
}
