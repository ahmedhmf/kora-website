import type { Observable } from 'rxjs';
import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  mediaUrl,
  STOREFRONT_API_BASE,
  STOREFRONT_CATALOG_ONLY,
  StorefrontApi,
  storeError,
} from './storefront-api';
import { formatEgp, formatRange, mergeCatalog } from './storefront-format';
import { CatalogPage, ProductSummary } from './storefront.models';

const base = 'https://example.test/api/';
const url = 'https://example.test/api/storefront/v1/products';
const path = '/storefront/v1/products/fixture/media/a0b00000-0000-4000-8000-000000000001';
const price = {
  currency: 'EGP',
  minorUnitExponent: 2,
  taxInclusive: true,
  minAmountMinor: 109900,
  maxAmountMinor: 149900,
} as const;
const fixture: ProductSummary = {
  slug: 'fixture',
  market: 'EG',
  category: 'football',
  featured: true,
  name: 'TEST',
  shortDescription: 'TEST',
  price,
  availability: 'in_stock',
  image: { id: 'a0b00000-0000-4000-8000-000000000001', alt: '', path },
};

describe('public storefront API', () => {
  let api: StorefrontApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_API_BASE, useValue: base },
      ],
    });
    api = TestBed.inject(StorefrontApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());

  it('sends only public filters, including false and opaque cursors, without credentials or transfer cache', () => {
    const page: CatalogPage = { market: 'EG', locale: 'ar', items: [], nextCursor: 'another-page' };
    api
      .catalog({
        locale: 'ar',
        category: 'football',
        featured: false,
        limit: 12,
        cursor: 'opaque_cursor',
      })
      .subscribe((result) => expect(result).toEqual(page));
    const req = http.expectOne((r) => r.url === url);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.keys()).toEqual([
      'locale',
      'category',
      'featured',
      'limit',
      'cursor',
    ]);
    expect(req.request.params.get('featured')).toBe('false');
    expect(req.request.params.get('cursor')).toBe('opaque_cursor');
    expect(req.request.withCredentials).toBe(false);
    expect(req.request.credentials).toBe('omit');
    expect(req.request.cache).toBe('no-store');
    expect(req.request.transferCache).toBe(false);
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(page);
  });

  it('does not send an absent cursor on a new query', () => {
    api.catalog({ locale: 'en' }).subscribe();
    const req = http.expectOne(url + '?locale=en');
    req.flush({ market: 'EG', locale: 'en', items: [fixture], nextCursor: null });
  });

  it('requests a localized detail and surfaces a 404 without mock fallback', () => {
    api
      .product('fixture', 'ar')
      .subscribe({ error: (e) => expect(storeError(e)).toBe('unavailable') });
    http.expectOne(url + '/fixture?locale=ar').flush({}, { status: 404, statusText: 'Not Found' });
  });

  it('preserves the proxy prefix and rejects private or external media paths', () => {
    expect(api.image(path)).toBe(base.slice(0, -1) + path);
    expect(() => mediaUrl(base, 'https://example.test/private')).toThrow();
    expect(() => mediaUrl(base, '/attachments/1')).toThrow();
    expect(() => mediaUrl(base, path + '?token=123')).toThrow();
  });

  it('maps HTTP failures to safe context codes', () => {
    const cases = [
      [0, 'network'],
      [400, 'invalid'],
      [404, 'unavailable'],
      [409, 'conflict'],
      [429, 'rate-limited'],
      [503, 'temporary'],
    ] as const;
    for (const [status, code] of cases)
      expect(storeError(new HttpErrorResponse({ status }))).toBe(code);
  });
});

describe('storefront formatting and merging', () => {
  it('formats exact EGP minor units in both languages', () => {
    expect(formatEgp(109900, 'en')).toBe(
      new Intl.NumberFormat('en-EG', { style: 'currency', currency: 'EGP' }).format(1099),
    );
    expect(formatEgp(123456, 'ar')).toBe(
      new Intl.NumberFormat('ar-EG', { style: 'currency', currency: 'EGP' }).format(1234.56),
    );
    expect(formatRange(price, 'en')).toContain('From ');
    expect(formatRange(price, 'ar')).toContain('من ');
    expect(formatRange({ ...price, maxAmountMinor: price.minAmountMinor }, 'en')).toBe(
      formatEgp(109900, 'en'),
    );
  });

  it('deduplicates slugs across pages without losing a page with no products', () => {
    const second = { ...fixture, slug: 'second' };
    expect(mergeCatalog([fixture], [])).toEqual([fixture]);
    expect(
      mergeCatalog([fixture], [second, { ...fixture, name: 'Updated' }]).map((x) => x.slug),
    ).toEqual(['fixture', 'second']);
    expect(mergeCatalog([fixture], [{ ...fixture, name: 'Updated' }])[0].name).toBe('Updated');
  });
});

describe('live catalog-only preview', () => {
  it('blocks every checkout endpoint before any HTTP request', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_API_BASE, useValue: '/api' },
        { provide: STOREFRONT_CATALOG_ONLY, useValue: true },
      ],
    });
    const api = TestBed.inject(StorefrontApi);
    const http = TestBed.inject(HttpTestingController);
    const request = { items: [], locale: 'en' as const, governorate: 'Cairo' };
    const body = {
      ...request,
      paymentMethod: 'cod' as const,
      expectedShippingMinor: 0,
      customerName: 'Test',
      customerPhone: '',
      shippingCity: '',
      shippingAddress: '',
    };
    let blocked = 0;
    const calls: Observable<unknown>[] = [
      api.governorates(),
      api.quote(request),
      api.session('test'),
      api.createOrder('test', body),
      api.track('test'),
      api.startPayment('test'),
    ];
    for (const call of calls) {
      call.subscribe({
        error: (e) => {
          expect(storeError(e)).toBe('unavailable');
          blocked++;
        },
      });
    }
    expect(blocked).toBe(6);
    http.expectNone(() => true);
    api.catalog({ locale: 'ar' }).subscribe();
    http
      .expectOne('/api/storefront/v1/products?locale=ar')
      .flush({ market: 'EG', locale: 'ar', items: [], nextCursor: null });
    expect(api.image(path)).toBe('/api' + path);
    http.verify();
  });
});
