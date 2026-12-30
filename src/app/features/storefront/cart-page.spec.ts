import {MerchandisingApi} from './merchandising';
import {of} from 'rxjs';
import {CustomerAccountApi} from './customer-account-api';
import {signal as accountSignal} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { CART_STORAGE_KEY, StorefrontCart } from './storefront-cart';
import { STOREFRONT_API_BASE } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { product } from './cart-test-fixture';

const url = 'https://test.invalid/api/storefront/v1/products';
describe('cart page with public API revalidation', () => {
  let http: HttpTestingController;
  let cart: StorefrontCart;
  beforeEach(() => {
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem('kora.store.locale');
    TestBed.configureTestingModule({
      providers: [
        {provide:MerchandisingApi,useValue:{load:()=>of({enabled:false,bundles:[],related:[]})}},
        {provide:CustomerAccountApi,useValue:{enabled:accountSignal(false),profile:accountSignal(null),ready:accountSignal(true),ensure:async()=>{}}},
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_API_BASE, useValue: 'https://test.invalid/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    cart = TestBed.inject(StorefrontCart);
  });
  afterEach(() => {
    http.verify();
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem('kora.store.locale');
  });

  it('keeps the premium cart on the shared validated basket with classic fallback', async () => {
    cart.add(product(), 1, 3);
    const harness = await RouterTestingHarness.create('/cart-preview');
    const detail = product();
    detail.variants[0].maxOrderQuantity = 2;
    http.expectOne(url + '/fixture?locale=en').flush(detail);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.premium-transaction')).not.toBeNull();
    expect(root.querySelector('.premium-cart')).not.toBeNull();
    expect(root.querySelector('.item-name')?.getAttribute('href')).toBe('/shop-preview/fixture');
    expect(root.querySelector('a[href="/checkout-preview"]')).toBeNull();
    expect(root.querySelector('.store-header a[href="/cart"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('button[aria-label="Decrease quantity"]')!.click();
    harness.detectChanges();
    http.expectOne('https://test.invalid/api/storefront/v1/checkout/governorates').flush({country:'EG',governorates:['Cairo']});
    harness.detectChanges();
    expect(cart.count()).toBe(2);
    expect(root.querySelector('a[href="/checkout-preview"]')).not.toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    await harness.navigateByUrl('/cart');
    http.expectOne(url + '/fixture?locale=en').flush(detail);
    harness.detectChanges();
    http.expectOne('https://test.invalid/api/storefront/v1/checkout/governorates').flush({country:'EG',governorates:['Cairo']});
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.premium-cart')).toBeNull();
    expect(harness.routeNativeElement?.querySelector('a[href="/checkout"]')).not.toBeNull();
    expect(cart.count()).toBe(2);
  });

  it('fetches each unique listing once, excludes unavailable lines, detects and accepts new price, and recalculates quantity', async () => {
    cart.add(product(), 1, 2);
    cart.add(product(), 2, 1);
    cart.add(product('second', 'en', 3), 3, 1);
    const harness = await RouterTestingHarness.create('/cart');
    const first = product();
    first.variants[0].price.amountMinor = 120000;
    first.variants[1].availability = 'out_of_stock';
    http.expectOne(url + '/fixture?locale=en').flush(first);
    http.expectOne(url + '/second?locale=en').flush({}, { status: 404, statusText: 'Not found' });
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelectorAll('.cart-item').length).toBe(3);
    expect(root.querySelector('.summary-total')?.textContent).toContain('2,400.00');
    expect(root.textContent).toContain('Price changed from');
    expect(root.textContent).toContain('1,000.00');
    expect(root.textContent).toContain('Out of stock');
    expect(root.textContent).toContain('no longer available');
    expect(root.querySelector('.summary-total')?.textContent).toContain('Available items subtotal');
    expect(root.textContent).toContain('Online checkout is not available yet.');
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(100000);
    const accept = [...root.querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Accept updated prices'),
    )!;
    accept.click();
    harness.detectChanges();
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(120000);
    expect(root.textContent).not.toContain('Price changed from');
    const firstRow = root.querySelector('.cart-item')!;
    (firstRow.querySelector('button[aria-label="Increase quantity"]') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(cart.count()).toBe(5);
    expect(root.querySelector('.summary-total')?.textContent).toContain('3,600.00');
    const disabled = root.querySelectorAll<HTMLButtonElement>(
      '.cart-item button[aria-label="Increase quantity"]',
    );
    expect(disabled[1].disabled).toBe(true);
    expect(disabled[2].disabled).toBe(true);
    http.expectNone(() => true);
  });

  it('blocks checkout for a saved quantity above current stock and lets the customer reduce it', async () => {
    cart.add(product(), 1, 3);
    const harness = await RouterTestingHarness.create('/cart');
    const detail = product();
    detail.variants[0].maxOrderQuantity = 2;
    http.expectOne(url + '/fixture?locale=en').flush(detail);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Available quantity: 2');
    expect(root.querySelector<HTMLButtonElement>('button[aria-label="Increase quantity"]')?.disabled).toBe(true);
    expect(root.querySelector('a[href="/checkout"]')).toBeNull();
    root.querySelector<HTMLButtonElement>('button[aria-label="Decrease quantity"]')!.click();
    harness.detectChanges();
    expect(cart.count()).toBe(2);
    http.expectOne('https://test.invalid/api/storefront/v1/checkout/governorates').flush({country:'EG',governorates:['Cairo']});
    harness.detectChanges();
    expect(root.querySelector('a[href="/checkout"]')).not.toBeNull();
    expect(root.querySelector<HTMLButtonElement>('button[aria-label="Increase quantity"]')?.disabled).toBe(true);
  });

  it('preserves unverified lines on network failure, retries, and removes items without order requests', async () => {
    cart.add(product(), 1, 1);
    const harness = await RouterTestingHarness.create('/cart');
    http.expectOne(url + '/fixture?locale=en').error(new ProgressEvent('error'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Could not verify this item');
    expect(root.textContent).toContain('Last seen:');
    expect(root.querySelector('.summary-total')?.textContent).toContain('—');
    expect(cart.count()).toBe(1);
    (root.querySelector('.refresh') as HTMLButtonElement).click();
    harness.detectChanges();
    http.expectOne(url + '/fixture?locale=en').flush(product());
    harness.detectChanges();
    expect(root.querySelector('.summary-total')?.textContent).toContain('1,000.00');
    http
      .expectOne('https://test.invalid/api/storefront/v1/checkout/governorates')
      .flush({}, { status: 404, statusText: 'Disabled' });
    (root.querySelector('.remove') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(cart.count()).toBe(0);
    expect(root.textContent).toContain('Your cart is empty');
    await harness.navigateByUrl('/checkout');
    http.expectNone(() => true);
  });

  it('offers Egypt and active governorates as dropdowns with Arabic labels and unchanged quote keys', async () => {
    cart.add(product(), 1, 1);
    TestBed.inject(StorefrontLanguage).set('ar');
    const harness = await RouterTestingHarness.create('/checkout');
    http.expectOne('https://test.invalid/api/storefront/v1/checkout/governorates').flush({
      country:'EG',governorates:['Cairo','Legacy zone'],regions:[
        {value:'Cairo',nameEn:'Cairo',nameAr:'القاهرة'},
        {value:'Giza',nameEn:'Giza',nameAr:'الجيزة'}
      ],paymentMethods:['cod']
    });
    harness.detectChanges();
    for(const req of http.match('/checkout-sitekey.php'))req.flush({}, {status:503,statusText:'Disabled'});
    const root=harness.routeNativeElement!;
    const country=root.querySelector<HTMLSelectElement>('select[name="country"]')!;
    const regions=root.querySelector<HTMLSelectElement>('select[name="governorate"]')!;
    expect(country.options[0].value).toBe('EG');
    expect(country.options[0].textContent).toContain('مصر');
    expect(Array.from(regions.options).map(o=>o.value).sort()).toEqual(['','Cairo','Legacy zone']);
    expect(Array.from(regions.options).find(o=>o.value==='Cairo')?.textContent).toContain('القاهرة');
    expect(Array.from(regions.options).find(o=>o.value==='Legacy zone')?.textContent).toContain('Legacy zone');
    TestBed.inject(StorefrontLanguage).set('en');harness.detectChanges();
    expect(Array.from(regions.options).find(o=>o.value==='Cairo')?.textContent).toContain('Cairo');
  });

  it('cancels stale locale requests and renders Arabic with the same SKU and quantity', async () => {
    cart.add(product(), 2, 3);
    const harness = await RouterTestingHarness.create('/cart');
    const en = http.expectOne(url + '/fixture?locale=en');
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    expect(en.cancelled).toBe(true);
    http.expectOne(url + '/fixture?locale=ar').flush(product('fixture', 'ar'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.store')?.getAttribute('dir')).toBe('rtl');
    expect(root.querySelector('.item-name')?.textContent).toContain('منتج تجريبي');
    expect(root.querySelector('output')?.textContent?.trim()).toBe('٣');
    expect(cart.quoteItems()).toEqual([{ slug: 'fixture', productId: 2, quantity: 3 }]);
    expect(root.querySelector('.cart-count')?.textContent?.trim()).toBe('٣');
    http
      .expectOne('https://test.invalid/api/storefront/v1/checkout/governorates')
      .flush({ country: 'EG', governorates: ['Cairo'] });
    harness.detectChanges();
    expect(root.querySelector('a[href="/checkout"]')).not.toBeNull();
  });
});
