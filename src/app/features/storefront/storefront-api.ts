import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable, of, throwError, TimeoutError } from 'rxjs';
import {
  CartLine,
  CatalogPage,
  CatalogQuery,
  ProductDetail,
  StoreLocale,
  GovernoratesResponse,
  QuoteRequest,
  QuoteResponse,
  SessionResponse,
  GuestOrderRequest,
  TrackingResponse,
  ReturnRequest, ReturnStatus,
} from './storefront.models';
import { STOREFRONT_PRERENDER, snapshotPage, snapshotProduct } from './storefront-prerender';
import { storefrontConfig } from './storefront.config';

export const STOREFRONT_API_BASE = new InjectionToken<string>('Public storefront API base', {
  providedIn: 'root',
  factory: () => storefrontConfig.apiBase,
});

export const STOREFRONT_CATALOG_ONLY = new InjectionToken<boolean>('Read-only storefront preview', {
  providedIn: 'root',
  factory: () => storefrontConfig.catalogOnly,
});

export function mediaUrl(base: string, path: string): string {
  // Reject arbitrary or private paths. Media IDs are UUIDs in the current API.
  if (
    !/^\/storefront\/v1\/products\/[a-z0-9]+(?:-[a-z0-9]+)*\/media\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(
      path,
    )
  ) {
    throw new Error('Invalid public catalog media path');
  }
  return base.replace(/\/+$/, '') + path;
}

export function rotationUrl(base:string,path:string):string {
  if(!/^\/storefront\/v1\/products\/[a-z0-9]+(?:-[a-z0-9]+)*\/rotation\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(path))throw Error('Invalid public rotation path');
  return base.replace(/\/+$/,'')+path;
}

export type StoreError =
  'invalid' | 'unavailable' | 'conflict' | 'rate-limited' | 'temporary' | 'network' | 'unexpected';

export function storeError(error: unknown): StoreError {
  if (error instanceof TimeoutError) return 'temporary';
  if (!(error instanceof HttpErrorResponse)) return 'unexpected';
  switch (error.status) {
    case 0:
      return 'network';
    case 400:
      return 'invalid';
    case 404:
      return 'unavailable';
    case 409:
      return 'conflict';
    case 429:
      return 'rate-limited';
    default:
      return error.status >= 500 ? 'temporary' : 'unexpected';
  }
}

@Injectable({ providedIn: 'root' })
export class StorefrontApi {
  private readonly http = inject(HttpClient);
  private readonly snapshot = inject(STOREFRONT_PRERENDER, { optional: true });
  private readonly catalogOnly = inject(STOREFRONT_CATALOG_ONLY);
  private readonly base = inject(STOREFRONT_API_BASE).replace(/\/+$/, '');
  private readonly checkoutUrl = this.base + '/storefront/v1/checkout';
  private readonly productsUrl = this.base + '/storefront/v1/products';
  // No staff credentials, cookies, or SSR transfer-cache of mutable data.
  private readonly options = {
    credentials: 'omit',
    withCredentials: false,
    cache: 'no-store',
    transferCache: false,
  } as const;

  catalog(query: CatalogQuery): Observable<CatalogPage> {
    if (this.snapshot) return of(snapshotPage(this.snapshot, query));
    let params = new HttpParams().set('locale', query.locale);
    if (query.category !== undefined) params = params.set('category', query.category);
    if (query.featured !== undefined) params = params.set('featured', query.featured);
    if (query.limit !== undefined) params = params.set('limit', query.limit);
    if (query.cursor !== undefined) params = params.set('cursor', query.cursor);
    return this.http.get<CatalogPage>(this.productsUrl, { ...this.options, params, timeout:15000 });
  }

  product(slug: string, locale: StoreLocale): Observable<ProductDetail> {
    if (this.snapshot) {
      const p = snapshotProduct(this.snapshot, locale, slug);
      return p ? of(p) : throwError(() => new HttpErrorResponse({ status: 404 }));
    }
    return this.http.get<ProductDetail>(this.productsUrl + '/' + encodeURIComponent(slug), {
      ...this.options,
      params: new HttpParams().set('locale', locale),
      timeout:15000,
    });
  }

  governorates(): Observable<GovernoratesResponse> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.get<GovernoratesResponse>(this.checkoutUrl + '/governorates', {...this.options,timeout:15000});
  }

  saveCartReminder(request: {items: CartLine[]; email: string; locale: StoreLocale; consent: true; turnstileToken: string}) {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<{accepted: boolean; manageToken: string}>(this.checkoutUrl + '/cart-reminder', request, this.options);
  }
  recoverCart(token: string) {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.get<{items: CartLine[]; locale: StoreLocale}>(this.checkoutUrl + '/cart-reminder', {...this.options, headers:{Authorization:'Bearer '+token}});
  }
  stopCartReminder(token: string) {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<{accepted: boolean}>(this.checkoutUrl + '/cart-reminder/stop', {}, {...this.options, headers:{Authorization:'Bearer '+token}});
  }

  quote(request: QuoteRequest): Observable<QuoteResponse> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<QuoteResponse>(this.checkoutUrl + '/quote', request, {...this.options,timeout:15000});
  }

  session(turnstileToken: string): Observable<SessionResponse> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<SessionResponse>(
      this.checkoutUrl + '/session',
      { turnstileToken },
      this.options,
    );
  }

  createOrder(token: string, request: GuestOrderRequest): Observable<TrackingResponse> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<TrackingResponse>(this.checkoutUrl + '/order', request, {
      ...this.options,
      headers: { Authorization: 'Bearer ' + token },
    });
  }

  startPayment(token: string): Observable<{checkoutUrl: string}> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.post<{checkoutUrl: string}>(this.checkoutUrl + '/payment', {}, {
      ...this.options, headers: { Authorization: 'Bearer ' + token },
    });
  }

  track(token: string): Observable<TrackingResponse> {
    if (this.catalogOnly) return this.checkoutDisabled();
    return this.http.get<TrackingResponse>(this.checkoutUrl + '/order', {
      ...this.options,
      headers: { Authorization: 'Bearer ' + token },
    });
  }

  returns(token:string){if(this.catalogOnly)return this.checkoutDisabled();return this.http.get<ReturnStatus>(this.checkoutUrl+'/returns',{...this.options,headers:{Authorization:'Bearer '+token}});}
  requestReturn(token:string,body:ReturnRequest){if(this.catalogOnly)return this.checkoutDisabled();return this.http.post<{id:string}>(this.checkoutUrl+'/returns',body,{...this.options,headers:{Authorization:'Bearer '+token}});}
  returnPhoto(token:string,id:string,file:File){if(this.catalogOnly)return this.checkoutDisabled();const body=new FormData();body.append('file',file);return this.http.post<{id:string}>(this.checkoutUrl+'/returns/'+encodeURIComponent(id)+'/photos',body,{...this.options,headers:{Authorization:'Bearer '+token}});}
  private checkoutDisabled(): Observable<never> {
    return throwError(
      () =>
        new HttpErrorResponse({
          status: 404,
          statusText: 'Checkout disabled in read-only preview',
        }),
    );
  }

  rotation(path:string):string {return rotationUrl(this.base,path);}

  image(path: string): string {
    return mediaUrl(this.base, path);
  }
}
