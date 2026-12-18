import { HttpClient, HttpErrorResponse, HttpParams } from '@angular/common/http';
import { inject, Injectable, InjectionToken } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CatalogPage,
  CatalogQuery,
  ProductDetail,
  StoreLocale,
  GovernoratesResponse,
  QuoteRequest,
  QuoteResponse,
  SessionResponse,
  CodOrderRequest,
  TrackingResponse,
} from './storefront.models';
import { storefrontConfig } from './storefront.config';

export const STOREFRONT_API_BASE = new InjectionToken<string>('Public storefront API base', {
  providedIn: 'root',
  factory: () => storefrontConfig.apiBase,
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

export type StoreError =
  'invalid' | 'unavailable' | 'conflict' | 'rate-limited' | 'temporary' | 'network' | 'unexpected';

export function storeError(error: unknown): StoreError {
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
    let params = new HttpParams().set('locale', query.locale);
    if (query.category !== undefined) params = params.set('category', query.category);
    if (query.featured !== undefined) params = params.set('featured', query.featured);
    if (query.limit !== undefined) params = params.set('limit', query.limit);
    if (query.cursor !== undefined) params = params.set('cursor', query.cursor);
    return this.http.get<CatalogPage>(this.productsUrl, { ...this.options, params });
  }

  product(slug: string, locale: StoreLocale): Observable<ProductDetail> {
    return this.http.get<ProductDetail>(this.productsUrl + '/' + encodeURIComponent(slug), {
      ...this.options,
      params: new HttpParams().set('locale', locale),
    });
  }

  governorates(): Observable<GovernoratesResponse> {
    return this.http.get<GovernoratesResponse>(this.checkoutUrl + '/governorates', this.options);
  }

  quote(request: QuoteRequest): Observable<QuoteResponse> {
    return this.http.post<QuoteResponse>(this.checkoutUrl + '/quote', request, this.options);
  }

  session(turnstileToken: string): Observable<SessionResponse> {
    return this.http.post<SessionResponse>(
      this.checkoutUrl + '/session',
      { turnstileToken },
      this.options,
    );
  }

  createOrder(token: string, request: CodOrderRequest): Observable<TrackingResponse> {
    return this.http.post<TrackingResponse>(this.checkoutUrl + '/order', request, {
      ...this.options,
      headers: { Authorization: 'Bearer ' + token },
    });
  }

  track(token: string): Observable<TrackingResponse> {
    return this.http.get<TrackingResponse>(this.checkoutUrl + '/order', {
      ...this.options,
      headers: { Authorization: 'Bearer ' + token },
    });
  }

  image(path: string): string {
    return mediaUrl(this.base, path);
  }
}
