import { Observable, catchError, defer, expand, from, last, map, mergeMap, of, switchMap, toArray, EMPTY } from 'rxjs';
import { StorefrontApi } from '../storefront/storefront-api';
import { orderableQuantity, validPrice } from '../storefront/storefront-cart';
import { publicSpecifications } from '../storefront/public-specifications';
import { ProductDetail, ProductSummary, ProductVariant, StoreLocale } from '../storefront/storefront.models';

export type BallSport = 'football' | 'handball';
export interface AdvisorProduct { item: ProductSummary; detail: ProductDetail; }
export interface AdvisorCatalog { products: AdvisorProduct[]; incomplete: boolean; }
export interface AdvisorCriteria { use: string; surface: string; size: string; budgetMinor: number | null; }
export interface AdvisorMatch extends AdvisorProduct { variant: ProductVariant; use: string; surface: string; }
const MAX_PRODUCTS = 24;
const MAX_PAGES = 4;
const PAGE_SIZE = 12;

interface Scan {
  items: ProductSummary[];
  cursor: string | null;
  seen: Set<string>;
  pages: number;
  incomplete: boolean;
}

// Only the selected sport is scanned, on demand. Bounded and cancellable, including
// empty intermediate pages and opaque/repeating cursors. No client-side staff data.
export function loadAdvisorCatalog(api: StorefrontApi, sport: BallSport, locale: StoreLocale): Observable<AdvisorCatalog> {
  const request = (previous: Scan, cursor?: string): Observable<Scan> => api.catalog({locale,category:sport,limit:PAGE_SIZE,cursor}).pipe(map(page => {
    if (page.locale !== locale || page.market !== 'EG' || !Array.isArray(page.items)) throw new Error('Invalid advisor catalog');
    const all = new Map(previous.items.map(item => [item.slug,item]));
    for (const item of page.items) if (item.category === sport && item.market === 'EG' && item.availability === 'in_stock') all.set(item.slug,item);
    const pages = previous.pages+1;
    const seen = new Set(previous.seen);
    if (cursor) seen.add(cursor);
    const next = page.nextCursor;
    const stop = next !== null && (pages >= MAX_PAGES || all.size >= MAX_PRODUCTS || seen.has(next));
    return {items:[...all.values()].slice(0,MAX_PRODUCTS),cursor:stop?null:next,seen,pages,incomplete:stop || all.size>MAX_PRODUCTS};
  }));
  return defer(() => request({items:[],cursor:null,seen:new Set(),pages:0,incomplete:false})).pipe(
    expand(scan=>scan.cursor === null ? EMPTY : request(scan,scan.cursor)),
    last(),
    switchMap(scan=>from(scan.items).pipe(
      mergeMap(item=>api.product(item.slug,locale).pipe(
        map(detail=>detail.slug === item.slug && detail.category === sport && detail.locale === locale && detail.market === 'EG' && Array.isArray(detail.variants)
          ? {item,detail} : null),
        catchError(()=>of(null)),
      ),3),
      toArray(),
      map(results=>({products:results.filter((result):result is AdvisorProduct=>result!==null),incomplete:scan.incomplete || results.some(result=>result===null)})),
    )),
  );
}

export function sellableVariants(detail: ProductDetail): ProductVariant[] {
  return detail.variants.filter(v => (orderableQuantity(v) ?? 0)>0 && validPrice(v.price?.amountMinor) &&
    v.price.currency==='EGP' && v.price.minorUnitExponent===2 && v.price.taxInclusive===true && Number.isSafeInteger(v.productId) && v.productId>0);
}

function comparable(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/gu,' ').toLocaleLowerCase();
}
function spec(detail: ProductDetail,key: 'intendedUse'|'playingSurface'): string {
  return publicSpecifications(detail.specifications,detail.locale).find(s=>s.key===key)?.value ?? '';
}
export function advisorOptions(products: AdvisorProduct[],key:'intendedUse'|'playingSurface'|'size'): string[] {
  const options = new Map<string,string>();
  for (const {detail} of products) {
    const variants = sellableVariants(detail);
    if (!variants.length) continue;
    const values=key==='size' ? variants.map(v=>v.size??'') : [spec(detail,key)];
    for(const value of values) if(value.trim() && !options.has(comparable(value))) options.set(comparable(value),value);
  }
  return [...options.values()].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}

// Strict matches only. No inference from product names, free-form prose, price or
// brand hierarchy. The displayed price is that of a specific eligible SKU.
export function recommendBalls(products: AdvisorProduct[], criteria: AdvisorCriteria): AdvisorMatch[] {
  const matches: AdvisorMatch[] = [];
  for(const product of products) {
    const use=spec(product.detail,'intendedUse'),surface=spec(product.detail,'playingSurface');
    if(criteria.use && comparable(use)!==comparable(criteria.use) || criteria.surface && comparable(surface)!==comparable(criteria.surface)) continue;
    const variant=sellableVariants(product.detail).filter(v=>
      (!criteria.size || comparable(v.size??'')===comparable(criteria.size)) &&
      (criteria.budgetMinor===null || v.price.amountMinor<=criteria.budgetMinor)
    ).sort((a,b)=>a.price.amountMinor-b.price.amountMinor || a.productId-b.productId)[0];
    if(variant) matches.push({...product,variant,use,surface});
  }
  return matches.sort((a,b)=>a.variant.price.amountMinor-b.variant.price.amountMinor || a.detail.slug.localeCompare(b.detail.slug));
}

// An optional per-ball whole-EGP budget, accepting Arabic-Indic digits too.
export function parseAdvisorBudget(raw: string): number | null | undefined {
  const value=raw.trim().replace(/[٠-٩۰-۹]/g,d=>String(d.charCodeAt(0)-(d.charCodeAt(0)>=0x6f0?0x6f0:0x660)));
  if(!value) return null;
  if(!/^\d{1,7}$/.test(value)) return undefined;
  const amount=Number(value);
  return amount>=1 && amount<=1_000_000 ? amount*100 : undefined;
}
