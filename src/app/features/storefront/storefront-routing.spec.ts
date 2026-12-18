import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { STOREFRONT_API_BASE } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { CatalogPage, ProductSummary } from './storefront.models';

const url = 'https://test.invalid/api/storefront/v1/products';
const item: ProductSummary = {
  slug: 'fixture',
  market: 'EG',
  category: 'football',
  featured: false,
  name: 'Test fixture',
  shortDescription: '',
  availability: 'in_stock',
  price: {
    currency: 'EGP',
    minorUnitExponent: 2,
    taxInclusive: true,
    minAmountMinor: 10000,
    maxAmountMinor: 10000,
  },
  image: {
    id: 'a0b00000-0000-4000-8000-000000000001',
    alt: 'Test',
    path: '/storefront/v1/products/fixture/media/a0b00000-0000-4000-8000-000000000001',
  },
};
const page = (
  items: ProductSummary[],
  nextCursor: string | null,
  locale: 'en' | 'ar' = 'en',
): CatalogPage => ({ market: 'EG', locale, items, nextCursor });

describe('lazy storefront routes', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    localStorage.removeItem('kora.store.locale');
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_API_BASE, useValue: 'https://test.invalid/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    localStorage.removeItem('kora.store.locale');
  });

  it('keeps an opaque cursor on an empty page, loads later products, and resets catalog on Arabic switch', async () => {
    const harness = await RouterTestingHarness.create('/shop');
    http.expectOne(url + '?locale=en&limit=12').flush(page([item], 'empty'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Test fixture');
    const more = () =>
      [...root.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('Load more'),
      )!;
    more().click();
    http.expectOne(url + '?locale=en&limit=12&cursor=empty').flush(page([], 'final'));
    harness.detectChanges();
    expect(root.textContent).toContain('Test fixture');
    more().click();
    http
      .expectOne(url + '?locale=en&limit=12&cursor=final')
      .flush(page([{ ...item, slug: 'second', name: 'Second fixture' }], null));
    harness.detectChanges();
    expect(root.textContent).toContain('Second fixture');
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    http
      .expectOne(url + '?locale=ar&limit=12')
      .flush(page([{ ...item, name: 'منتج تجريبي' }], null, 'ar'));
    harness.detectChanges();
    expect(root.querySelector('.store')?.getAttribute('dir')).toBe('rtl');
    expect(root.textContent).toContain('منتج تجريبي');
    expect(root.textContent).not.toContain('Second fixture');
  });

  it('handles detail 404; checkout, cart and order routes do not call the API', async () => {
    const harness = await RouterTestingHarness.create('/shop/missing');
    http.expectOne(url + '/missing?locale=en').flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain(
      'This product is no longer available.',
    );
    for (const [path, title] of [
      ['/cart', 'Cart'],
      ['/checkout', 'Checkout'],
      ['/order', 'Order tracking'],
    ]) {
      await harness.navigateByUrl(path);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(title);
      expect(harness.routeNativeElement?.textContent).toContain(
        'This service is not available yet.',
      );
    }
  });

  it('cancels the previous locale request and restores the original document language on leaving the store', async () => {
    const initialDir = document.documentElement.getAttribute('dir');
    const initialLang = document.documentElement.getAttribute('lang');
    const harness = await RouterTestingHarness.create('/shop');
    const en = http.expectOne(url + '?locale=en&limit=12');
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    expect(en.cancelled).toBe(true);
    http.expectOne(url + '?locale=ar&limit=12').flush(page([], null, 'ar'));
    harness.detectChanges();
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
    await harness.navigateByUrl('/about');
    expect(document.documentElement.getAttribute('dir')).toBe(initialDir);
    expect(document.documentElement.getAttribute('lang')).toBe(initialLang);
    expect(harness.routeNativeElement?.textContent).toContain('A football creative lab');
  });
});
