import {MerchandisingApi} from './merchandising';
import {of} from 'rxjs';
import {CustomerAccountApi} from './customer-account-api';
import {signal as accountSignal} from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { provideLandingTranslations } from '../../core/i18n/landing-i18n';
import { routes } from '../../app.routes';
import { CanonicalUrlService } from '../../core/seo/canonical-url.service';
import { AnalyticsService } from '../../core/analytics/analytics.service';
import { HOME_SEO } from '../../core/seo/seo.config';
import { STOREFRONT_API_BASE } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { CART_STORAGE_KEY, StorefrontCart } from './storefront-cart';
import { CatalogPage, ProductDetail, ProductSummary } from './storefront.models';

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
    width: 1600,
    height: 1200,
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
    localStorage.removeItem(CART_STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [
        {provide:MerchandisingApi,useValue:{load:()=>of({enabled:false,bundles:[],related:[]})}},
        {provide:CustomerAccountApi,useValue:{enabled:accountSignal(false),profile:accountSignal(null),ready:accountSignal(true),ensure:async()=>{}}},
        provideRouter(routes),
        provideLandingTranslations(),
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
    localStorage.removeItem(CART_STORAGE_KEY);
  });

  it('measures catalog display, selection and comparison interactions with stable model IDs', async () => {
    const analytics = TestBed.inject(AnalyticsService);
    const active = vi.spyOn(analytics,'active').mockReturnValue(true);
    const events = vi.spyOn(analytics,'ecommerce');
    const compare = vi.spyOn(analytics,'comparisonItem');
    const opened = vi.spyOn(analytics,'comparisonOpened');
    try {
      const harness = await RouterTestingHarness.create('/shop');
      const second = {...item,slug:'drill',name:'Drill'};
      http.expectOne(url + '?locale=en&limit=12').flush(page([item,second],'next'));
      harness.detectChanges();
      const root = harness.routeNativeElement!;
      expect(events).toHaveBeenCalledWith('view_item_list',[
        expect.objectContaining({item_id:'fixture',index:0}),expect.objectContaining({item_id:'drill',index:1})
      ],expect.objectContaining({item_list_id:'shop_all'}));
      const buttons = root.querySelectorAll<HTMLButtonElement>('.compare-toggle');
      buttons[0].click(); buttons[1].click(); harness.detectChanges();
      expect(compare).toHaveBeenCalledWith('fixture','add');
      expect(compare).toHaveBeenCalledWith('drill','add');
      root.querySelector<HTMLButtonElement>('.compare-open')!.click();
      harness.detectChanges();
      expect(opened).toHaveBeenCalledWith(['fixture','drill']);
      const firstPending=http.expectOne(url+'/fixture?locale=en');
      const secondPending=http.expectOne(url+'/drill?locale=en');
      root.querySelector<HTMLButtonElement>('.compare-open')!.click();
      harness.detectChanges();
      expect(firstPending.cancelled).toBe(true);
      expect(secondPending.cancelled).toBe(true);
      const more = [...root.querySelectorAll<HTMLButtonElement>('button')].find(b=>b.textContent?.includes('Load more'))!;
      more.click();
      http.expectOne(url + '?locale=en&limit=12&cursor=next').flush(page([second,{...item,slug:'nadi'}],null));
      harness.detectChanges();
      expect(events.mock.calls.filter(call=>call[0]==='view_item_list')).toHaveLength(2);
      expect(events.mock.calls.filter(call=>call[0]==='view_item_list')[1][1]).toEqual([expect.objectContaining({item_id:'nadi',index:2})]);
      // Click an actual category card link. Angular RouterLink navigates after click.
      const link = root.querySelector<HTMLAnchorElement>('.product[href="/shop/fixture"]')!;
      // Modified click measures the link without making RouterLink start an unawaited navigation.
      const click = new MouseEvent('click',{bubbles:true,cancelable:true,ctrlKey:true});
      click.preventDefault();
      link.dispatchEvent(click);
      await harness.navigateByUrl('/shop/fixture');
      harness.detectChanges();
      expect(events).toHaveBeenCalledWith('select_item',[expect.objectContaining({item_id:'fixture'})],expect.objectContaining({item_list_id:'shop_all'}));
      http.expectOne(url+'/fixture?locale=en').flush({
        ...item,locale:'en',description:'Fixture',seoTitle:'',seoDescription:'',media:[{...item.image,primary:true}],
        variants:[
          {productId:1,size:'5',color:'Red',availability: 'in_stock', maxOrderQuantity: 20,price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:10000}},
          {productId:2,size:'5',color:'Blue',availability: 'in_stock', maxOrderQuantity: 20,price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:12000}},
        ]
      } satisfies ProductDetail);
      harness.detectChanges();
      expect(events.mock.calls.filter(call=>call[0]==='view_item')).toHaveLength(1);
      const blue=[...harness.routeNativeElement!.querySelectorAll<HTMLButtonElement>('.variant')].find(b=>b.textContent?.includes('Blue'))!;
      blue.click(); harness.detectChanges();
      expect(events.mock.calls.filter(call=>call[0]==='view_item')).toHaveLength(1);
      harness.routeNativeElement!.querySelector<HTMLButtonElement>('.add-cart')!.click();
      harness.detectChanges();
      expect(events).toHaveBeenCalledWith('add_to_cart',[expect.objectContaining({item_id:'fixture',item_variant:'2',price:120})]);
    } finally { active.mockRestore(); events.mockRestore(); compare.mockRestore(); opened.mockRestore(); }
  });

  it('keeps an opaque cursor on an empty page, loads later products, and resets catalog on Arabic switch', async () => {
    const harness = await RouterTestingHarness.create('/shop');
    http.expectOne(url + '?locale=en&limit=12').flush(page([item], 'empty'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.textContent).toContain('Test fixture');
    expect(root.querySelector('.product-image img')?.getAttribute('srcset')).toContain('?w=320 320w');
    expect(root.querySelector('.product-image img')?.getAttribute('width')).toBe('1600');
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

  it('resets the cursor on category and featured filter changes and cancels outstanding requests', async () => {
    const harness = await RouterTestingHarness.create('/shop?category=football');
    http.expectOne(url + '?locale=en&category=football&limit=12').flush(page([item], 'next'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.categories [aria-current]')?.textContent?.trim()).toBe('Football');
    const more = [...root.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('Load more'),
    )!;
    more.click();
    const pending = http.expectOne(url + '?locale=en&category=football&limit=12&cursor=next');
    await harness.navigateByUrl('/shop?category=handball&featured=true');
    expect(pending.cancelled).toBe(true);
    http
      .expectOne(url + '?locale=en&category=handball&featured=true&limit=12')
      .flush(page([], null));
    harness.detectChanges();
    expect(root.textContent).not.toContain('Test fixture');
    expect(root.textContent).toContain('No products found');
    expect(root.querySelector('.featured-filter')?.getAttribute('aria-current')).toBe('true');
    await harness.navigateByUrl('/shop?category=not-a-category&featured=false');
    http.expectOne(url + '?locale=en&limit=12').flush(page([item], null));
    harness.detectChanges();
    expect(root.querySelector('.categories [aria-current]')?.textContent?.trim()).toBe(
      'All products',
    );
  });

  it('compares up to four models on demand, with partial data, localized refresh and no new SEO route', async () => {
    const harness = await RouterTestingHarness.create('/shop');
    const summaries = [item, ...['drill', 'nadi', 'grind', 'fifth'].map(slug => ({ ...item, slug, name: slug }))];
    http.expectOne(url + '?locale=en&limit=12').flush(page(summaries, null));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    const select = (i: number) => root.querySelectorAll<HTMLButtonElement>('.compare-toggle')[i].click();
    const open = () => root.querySelector<HTMLButtonElement>('.compare-open')!;
    expect(open().disabled).toBe(true);
    select(0); select(1); select(2); select(3);
    harness.detectChanges();
    expect(root.querySelectorAll<HTMLButtonElement>('.compare-toggle')[4].disabled).toBe(true);
    expect(root.querySelector('app-product-comparison')).toBeNull();
    http.expectNone(url + '/fixture?locale=en');
    select(3); select(2);
    harness.detectChanges();
    open().click();
    harness.detectChanges();
    const detail = (slug: string, locale: 'en' | 'ar', specs: boolean): ProductDetail => ({
      slug, market: 'EG', category:'football', featured:false, name: locale === 'en' ? slug : 'منتج ' + slug,
      shortDescription: '', description: '', seoTitle: '', seoDescription: '', locale,
      variants: [
        {productId: 1, size:'5', color:'Red', availability: 'in_stock', maxOrderQuantity: 20, price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:100000}},
        {productId: 2, size:'4', color:'Blue', availability:'out_of_stock', price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:120000}},
      ],
      media: [{...item.image, primary:true}],
      specifications: specs ? [{key:'construction',label:'wrong label',value:locale === 'en' ? 'Hybrid' : 'هجين'}] : [],
    });
    http.expectOne(url + '/fixture?locale=en').flush(detail('fixture','en',true));
    http.expectOne(url + '/drill?locale=en').flush(detail('drill','en',false));
    harness.detectChanges();
    expect(root.querySelector('.comparison .price')?.textContent).toContain('1,000.00');
    expect(root.querySelector('.comparison .price')?.textContent).toContain('1,200.00');
    expect(root.querySelector('[data-specification="construction"]')?.textContent).toContain('Hybrid');
    expect(root.querySelector('[data-specification="construction"]')?.textContent).toContain('Not provided');
    expect(root.querySelector('[data-specification="construction"]')?.textContent).not.toContain('wrong label');
    expect(root.querySelector('.comparison a[href="/shop/drill"]')).not.toBeNull();
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/shop');
    // Keep the selection across filters and refresh localized details on language changes.
    await harness.navigateByUrl('/shop?category=football');
    http.expectOne(url + '?locale=en&category=football&limit=12').flush(page([item],null));
    harness.detectChanges();
    expect(root.querySelector('.comparison')?.textContent).toContain('Hybrid');
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    http.expectOne(url + '?locale=ar&category=football&limit=12').flush(page([item],null,'ar'));
    http.expectOne(url + '/fixture?locale=ar').flush(detail('fixture','ar',true));
    http.expectOne(url + '/drill?locale=ar').flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(root.querySelector('.comparison')?.textContent).toContain('هجين');
    expect(root.querySelector('.comparison')?.textContent).not.toContain('Hybrid');
    expect(root.querySelector('.comparison .failure')?.textContent).toContain('هذا المنتج غير متاح');
    expect(root.querySelector('.comparison a[href="/ar/shop/fixture"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.comparison .retry')!.click();
    harness.detectChanges();
    const pending = http.expectOne(url + '/fixture?locale=ar');
    const pendingOther = http.expectOne(url + '/drill?locale=ar');
    root.querySelector<HTMLButtonElement>('.compare-clear')!.click();
    harness.detectChanges();
    expect(pending.cancelled).toBe(true);
    expect(pendingOther.cancelled).toBe(true);
    expect(root.querySelector('.comparison')).toBeNull();
    expect(open().disabled).toBe(true);
  });

  it('renders the primary gallery image, SKU price, available options, localized metadata and quantity', async () => {
    const product: ProductDetail = {
      slug: item.slug,
      market: item.market,
      category: item.category,
      featured: item.featured,
      name: item.name,
      shortDescription: 'Short description',
      description: 'Full description',
      locale: 'en',
      seoTitle: 'Fixture SEO | KORA',
      seoDescription: 'Fixture meta description',
      specifications:[{key:'construction',label:'Construction',value:'Thermally bonded'}],
      faqs:[{key:'cleaning',question:'Untrusted question',answer:'Fixture care answer'},{key:'supplier',question:'Private',answer:'Do not display'}],
      variants: [
        {
          productId: 1,
          size: '5',
          color: 'Red',
          price: { amountMinor: 123450, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
          availability: 'in_stock', maxOrderQuantity: 20,
        },
        {
          productId: 2,
          size: '5',
          color: 'Black',
          price: { amountMinor: 150000, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
          availability: 'in_stock', maxOrderQuantity: 2,
        },
        {
          productId: 3,
          size: '4',
          color: 'Blue',
          price: { amountMinor: 99900, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
          availability: 'out_of_stock',
        },
      ],
      media: [
        { ...item.image, primary: false },
        {
          id: 'a0b00000-0000-4000-8000-000000000002',
          alt: 'Primary image',
          path: '/storefront/v1/products/fixture/media/a0b00000-0000-4000-8000-000000000002',
          primary: true,
        },
      ],
    };
    const harness = await RouterTestingHarness.create(
      '/shop/fixture?category=football&featured=true',
    );
    http.expectOne(url + '/fixture?locale=en').flush(product);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.main-image img')?.getAttribute('alt')).toBe('Primary image');
    expect(root.querySelector('.product-heading h1')?.textContent).toBe(item.name);
    expect(root.querySelector('.gallery-position')?.textContent).toContain('2 / 2');
    const previous = root.querySelector<HTMLButtonElement>('button[aria-label="Previous image"]')!;
    const next = root.querySelector<HTMLButtonElement>('button[aria-label="Next image"]')!;
    expect(next.disabled).toBe(true);
    previous.click();
    harness.detectChanges();
    expect(previous.disabled).toBe(true);
    expect(root.querySelector('.main-image img')?.getAttribute('alt')).toBe('Test');
    next.click();
    harness.detectChanges();
    expect(root.querySelector('.main-image img')?.getAttribute('alt')).toBe('Primary image');
    expect(root.querySelector('.purchase-policies a[href="/return-policy"]')).not.toBeNull();
    expect(root.querySelector('.purchase-policies a[href="/shipping-policy"]')).not.toBeNull();
    expect(root.querySelector('.price')?.textContent).toContain('1,234.50');
    expect(root.querySelector('.technical-grid')?.textContent).toContain('Thermally bonded');
    const faq = root.querySelector<HTMLDetailsElement>('.product-faq details')!;
    expect(faq.querySelector('summary')?.textContent?.trim()).toBe('How should I clean this ball?');
    expect(faq.querySelector('p')?.textContent).toBe('Fixture care answer');
    expect(root.querySelectorAll('.product-faq details')).toHaveLength(1);
    expect(root.querySelector('.product-faq')?.textContent).not.toContain('Do not display');
    expect(JSON.parse(document.querySelector('script[data-kora-seo]')!.textContent!).additionalProperty).toEqual([{'@type':'PropertyValue',propertyID:'construction',name:'Construction',value:'Thermally bonded'}]);
    expect(document.title).toBe(product.seoTitle);
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
      product.seoDescription,
    );
    expect(root.querySelector('.thumb[aria-pressed="true"]')?.getAttribute('aria-label')).toContain(
      'Image 2',
    );
    (root.querySelector('.thumb') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(root.querySelector('.main-image img')?.getAttribute('alt')).toBe('Test');
    const buttonByText = (text: string) =>
      [...root.querySelectorAll<HTMLButtonElement>('.variant')].find((b) =>
        b.textContent?.includes(text),
      )!;
    expect(buttonByText('4').disabled).toBe(true);
    expect(buttonByText('Blue').disabled).toBe(true);
    expect([...root.querySelectorAll('fieldset')][1].textContent).not.toContain('Blue');
    buttonByText('Black').click();
    harness.detectChanges();
    expect(root.querySelector('.price')?.textContent).toContain('1,500.00');
    (root.querySelector('button[aria-label="Increase quantity"]') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(root.querySelector('output')?.textContent?.trim()).toBe('2');
    expect(root.querySelector('.subtotal')?.textContent).toContain('3,000.00');
    expect(root.querySelector<HTMLButtonElement>('button[aria-label="Increase quantity"]')?.disabled).toBe(true);
    expect(root.querySelector('.add-cart')?.textContent).toContain('Add to cart');
    expect(root.querySelector('.crumbs a')?.getAttribute('href')).toBe(
      '/shop?category=football&featured=true',
    );
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    http
      .expectOne(url + '/fixture?locale=ar')
      .flush({ ...product, locale: 'ar', name: 'منتج', seoTitle: 'منتج | كورا', specifications:[{key:'construction',label:'طريقة التصنيع',value:'ملحومة حرارياً'}], faqs:[{key:'cleaning',question:'كيف أنظف هذه الكرة؟',answer:'إجابة العناية'}] });
    harness.detectChanges();
    expect(root.querySelector('.store')?.getAttribute('dir')).toBe('rtl');
    expect(root.querySelector('.variant[aria-pressed="true"]')?.textContent).toContain('5');
    expect(buttonByText('Black').getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('output')?.textContent?.trim()).toBe('٢');
    expect(document.title).toBe('منتج | كورا');
    expect(root.querySelector('.technical-grid')?.textContent).toContain('ملحومة حرارياً');
    expect(root.querySelector('.product-faq')?.textContent).toContain('إجابة العناية');
    expect(root.querySelector('.product-faq')?.textContent).not.toContain('Fixture care answer');
    expect(root.querySelector('.purchase-policies a[href="/ar/return-policy"]')).not.toBeNull();
    expect(root.querySelector('.purchase-policies a[href="/ar/shipping-policy"]')).not.toBeNull();
    expect(root.querySelector('button[aria-label="الصورة التالية"]')).not.toBeNull();
    expect(root.querySelector('.technical-grid')?.textContent).not.toContain('Thermally bonded');
    (root.querySelector('.add-cart') as HTMLButtonElement).click();
    harness.detectChanges();
    expect(TestBed.inject(StorefrontCart).quoteItems()).toEqual([
      { slug: 'fixture', productId: 2, quantity: 2 },
    ]);
    expect(root.querySelector('.cart-count')?.textContent?.trim()).toBe('٢');
    expect(root.querySelector<HTMLButtonElement>('.add-cart')?.disabled).toBe(true);
    await harness.navigateByUrl('/cart');
    http.expectOne(url + '/fixture?locale=ar').flush({ ...product, locale: 'ar', name: 'منتج' });
    harness.detectChanges();
    http
      .expectOne('https://test.invalid/api/storefront/v1/checkout/governorates')
      .flush({}, { status: 404, statusText: 'Disabled' });
    expect(harness.routeNativeElement?.querySelector('.item-name')?.textContent).toContain('منتج');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe(
      'noindex, follow',
    );
  });

  it('shows a single sold-out SKU without inventing options or quantities', async () => {
    const harness = await RouterTestingHarness.create('/shop/fixture');
    http.expectOne(url + '/fixture?locale=en').flush({
      ...item,
      locale: 'en',
      description: '',
      seoTitle: '',
      seoDescription: '',
      variants: [
        {
          productId: 9,
          size: null,
          color: null,
          price: { amountMinor: 10000, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
          availability: 'out_of_stock',
        },
      ],
      media: [],
    } satisfies ProductDetail);
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.stock')?.textContent).toContain('Out of stock');
    expect(root.querySelector('fieldset')).toBeNull();
    expect(root.querySelector('.stepper')).toBeNull();
    expect(root.querySelector('.technical-specifications')).toBeNull();
    expect(root.querySelector('.product-faq')).toBeNull();
    expect(root.querySelector('.gallery-navigation')).toBeNull();
    expect(root.querySelector<HTMLButtonElement>('.add-cart')?.disabled).toBe(true);
    expect(root.querySelector('.main-image [role="img"]')?.getAttribute('aria-label')).toBe(
      'Image unavailable',
    );
  });

  it('opens the Arabic shop by URL and switches language with the same product and filters', async () => {
    TestBed.inject(CanonicalUrlService);
    const harness = await RouterTestingHarness.create('/ar/shop?category=football');
    http.expectOne(url + '?locale=ar&category=football&limit=12').flush(page([item], null, 'ar'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.product')?.getAttribute('href')).toBe('/ar/shop/fixture?category=football');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/ar/shop');
    await harness.navigateByUrl('/ar/shop/fixture?category=football');
    const product: ProductDetail = {
      slug: item.slug, market: 'EG', category: 'football', featured: false, name: 'منتج',
      shortDescription: 'منتج', description: 'تفاصيل', locale: 'ar', seoTitle: '', seoDescription: '',
      variants: [{ productId: 1, size: null, color: null, price: { amountMinor: 149900, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true }, availability: 'in_stock', maxOrderQuantity: 20 }],
      media: [{ ...item.image, primary: true }],
    };
    http.expectOne(url + '/fixture?locale=ar').flush(product);
    harness.detectChanges();
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/ar/shop/fixture');
    expect(document.querySelector('link[hreflang="en"]')?.getAttribute('href')).toBe('https://korafc.com/shop/fixture');
    const data = JSON.parse(document.querySelector('script[data-kora-seo]')!.textContent!);
    expect(data.offers.price).toBe('1499.00');
    expect(data.offers.availability).toBe('https://schema.org/InStock');
    (root.querySelector('.language button[lang="en"]') as HTMLButtonElement).click();
    await new Promise(resolve => setTimeout(resolve, 0));
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/shop/fixture?category=football');
    http.expectOne(url + '/fixture?locale=en').flush({ ...product, locale: 'en', name: 'Product' });
    harness.detectChanges();
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/shop/fixture');
    await harness.navigateByUrl('/cart');
    http.verify();
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('script[data-kora-seo]')).toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
  });

  it('preselects the exact Merchant SKU even when sold out and preserves parent canonical', async () => {
    const harness = await RouterTestingHarness.create('/shop/fixture/variant/2');
    const price={currency:'EGP',minorUnitExponent:2,taxInclusive:true} as const;
    http.expectOne(url + '/fixture?locale=en').flush({
      ...item, locale:'en', description:'Product',seoTitle:'',seoDescription:'',
      media:[{...item.image,primary:true}],
      variants:[
        {productId:1,size:'5',color:null,price:{...price,amountMinor:10000},availability: 'in_stock', maxOrderQuantity: 20},
        {productId:2,size:'4',color:null,price:{...price,amountMinor:25000},availability:'out_of_stock'}
      ]
    } satisfies ProductDetail);
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    expect(root.querySelector('.price')?.textContent).toContain('250.00');
    expect(root.querySelector('.stock')?.textContent).toContain('Out of stock');
    const schema=JSON.parse(document.querySelector('script[data-kora-seo]')!.textContent!);
    expect(schema.offers.price).toBe('250.00');
    expect(schema.offers.availability).toBe('https://schema.org/OutOfStock');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/shop/fixture');
  });

  it('exposes localized policy links in the shop and keeps checkout policy links in a new tab', async () => {
    TestBed.inject(CanonicalUrlService);
    const harness = await RouterTestingHarness.create('/ar/shop');
    http.expectOne(url + '?locale=ar&limit=12').flush(page([],null,'ar'));
    harness.detectChanges();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('footer a[href="/ar/return-policy"]')).not.toBeNull();
    expect(root.querySelector('footer a[href="/ar/shipping-policy"]')).not.toBeNull();
    await harness.navigateByUrl('/checkout');
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('a[href="/ar/return-policy"][target="_blank"]')).not.toBeNull();
    expect(harness.routeNativeElement?.querySelector('a[href="/ar/shipping-policy"][target="_blank"]')).not.toBeNull();
  });

  it('renders direct Arabic return and provisional shipping pages and switches language', async () => {
    TestBed.inject(CanonicalUrlService);
    const harness = await RouterTestingHarness.create('/ar/return-policy');
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('الاسترجاع والضمان');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/ar/return-policy');
    await harness.navigateByUrl('/return-policy');
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain('Returns');
    expect(document.documentElement.lang).toBe('en');
    await harness.navigateByUrl('/shipping-policy');
    harness.detectChanges();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(harness.routeNativeElement?.textContent).toContain('have not yet been confirmed');
  });

  it('handles detail 404; checkout, cart and order routes do not call the API', async () => {
    const harness = await RouterTestingHarness.create('/shop/missing');
    http.expectOne(url + '/missing?locale=en').flush({}, { status: 404, statusText: 'Not Found' });
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain(
      'This product is no longer available.',
    );
    await harness.navigateByUrl('/cart');
    expect(harness.routeNativeElement?.textContent).toContain('Your cart is empty');
    for (const [path, title] of [
      ['/checkout', 'Checkout'],
      ['/order', 'Order tracking'],
    ]) {
      await harness.navigateByUrl(path);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toContain(title);
      expect(harness.routeNativeElement?.textContent).toContain(
        path === '/checkout' ? 'Your cart is empty' : 'No order available to track',
      );
    }
  });

  it('cancels the previous locale request and restores the original document language on leaving the store', async () => {
    TestBed.inject(CanonicalUrlService);
    const harness = await RouterTestingHarness.create('/shop');
    const en = http.expectOne(url + '?locale=en&limit=12');
    TestBed.inject(StorefrontLanguage).set('ar');
    harness.detectChanges();
    expect(en.cancelled).toBe(true);
    http.expectOne(url + '?locale=ar&limit=12').flush(page([], null, 'ar'));
    harness.detectChanges();
    expect(document.documentElement.getAttribute('lang')).toBe('ar');
    expect(document.documentElement.classList.contains('kora-storefront-active')).toBe(true);
    await harness.navigateByUrl('/about');
    expect(document.documentElement.getAttribute('dir')).toBe('ltr');
    expect(document.documentElement.getAttribute('lang')).toBe('en');
    expect(document.documentElement.classList.contains('kora-storefront-active')).toBe(false);
    expect(document.title).toBe(HOME_SEO.title);
    expect(document.head.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(HOME_SEO.description);
    expect(document.head.querySelectorAll('script[data-kora-seo]')).toHaveLength(1);
    // The former about page now redirects to the single landing page.
    expect(TestBed.inject(Router).url).toBe('/#identity');
    expect(harness.routeNativeElement?.textContent).toContain('MATCH BALLS');
  });
});
