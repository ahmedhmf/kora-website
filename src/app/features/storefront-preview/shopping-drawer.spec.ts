import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { provideLandingTranslations } from '../../core/i18n/landing-i18n';
import { CanonicalUrlService } from '../../core/seo/canonical-url.service';
import { STOREFRONT_API_BASE } from '../storefront/storefront-api';
import { CART_STORAGE_KEY, StorefrontCart } from '../storefront/storefront-cart';
import { ProductDetail, ProductSummary } from '../storefront/storefront.models';

const api='https://test.invalid/api/storefront/v1/products';
const money={currency:'EGP',minorUnitExponent:2,taxInclusive:true} as const;
const image={id:'aaaaaaaa-0000-4000-8000-000000000001',alt:'Test',path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-000000000001'};
const summary:ProductSummary={slug:'test-ball',market:'EG',category:'football',featured:false,name:'Test ball',shortDescription:'',availability:'in_stock',price:{...money,minAmountMinor:100000,maxAmountMinor:200000},image};
const detail:ProductDetail={...summary,locale:'en',description:'',seoTitle:'',seoDescription:'',media:[{...image,primary:true}],variants:[
  {productId:1,size:'5',color:'Red',price:{...money,amountMinor:100000},availability:'in_stock',maxOrderQuantity:2},
  {productId:2,size:'4',color:'Blue',price:{...money,amountMinor:200000},availability:'out_of_stock',maxOrderQuantity:0},
]};
describe('P5 shopping drawer',()=>{
  let http:HttpTestingController;
  const proto=HTMLDialogElement.prototype,show=Object.getOwnPropertyDescriptor(proto,'showModal'),close=Object.getOwnPropertyDescriptor(proto,'close');
  beforeEach(()=>{
    localStorage.removeItem(CART_STORAGE_KEY);localStorage.removeItem('kora.store.locale');
    Object.defineProperty(proto,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
    Object.defineProperty(proto,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
    TestBed.configureTestingModule({providers:[provideRouter(routes),provideLandingTranslations(),provideHttpClient(),provideHttpClientTesting(),{provide:STOREFRONT_API_BASE,useValue:'https://test.invalid/api'}]});
    http=TestBed.inject(HttpTestingController);TestBed.inject(CanonicalUrlService);
  });
  afterEach(()=>{
    if(show)Object.defineProperty(proto,'showModal',show);else Reflect.deleteProperty(proto,'showModal');
    if(close)Object.defineProperty(proto,'close',close);else Reflect.deleteProperty(proto,'close');
    http.verify();localStorage.removeItem(CART_STORAGE_KEY);localStorage.removeItem('kora.store.locale');
  });
  it('requires explicit variant choice, respects stock, and refreshes the same cart without accepting price changes',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[summary],nextCursor:null});harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const root=harness.routeNativeElement!,cart=TestBed.inject(StorefrontCart);
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    root.querySelector<HTMLButtonElement>('.variant-toolbar .quick-shop')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const drawer=root.querySelector('dialog.shopping-drawer')!;
    const select=drawer.querySelector<HTMLSelectElement>('select')!;
    const add=drawer.querySelector<HTMLButtonElement>('.quick-add')!;
    expect(add.disabled).toBe(true);
    expect(select.options[2].disabled).toBe(true);
    select.value='1';select.dispatchEvent(new Event('change',{bubbles:true}));harness.detectChanges();
    const increase=drawer.querySelector<HTMLButtonElement>('[aria-label="Increase quantity"]')!;
    increase.click();harness.detectChanges();expect(increase.disabled).toBe(true);
    add.click();harness.detectChanges();
    expect(cart.lines()[0].quantity).toBe(2);
    http.expectOne(api+'/test-ball?locale=en').flush({...detail,variants:[{...detail.variants[0],price:{...money,amountMinor:120000}},detail.variants[1]]});harness.detectChanges();
    expect(drawer.querySelector('.cart-row')?.textContent).toContain('Price changed');
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(100000);
    expect(drawer.querySelector<HTMLButtonElement>('[aria-label="Increase quantity: Test ball"]')?.disabled).toBe(true);
    expect(drawer.querySelector('[data-subtotal]')?.textContent).toContain('2,400');
    drawer.querySelector<HTMLButtonElement>('[aria-label="Decrease quantity: Test ball"]')!.click();harness.detectChanges();
    expect(cart.lines()[0].quantity).toBe(1);
    expect(drawer.querySelector<HTMLButtonElement>('[aria-label="Increase quantity: Test ball"]')?.disabled).toBe(false);
    expect(drawer.querySelector('.review-cart')?.getAttribute('href')).toBe('/cart-preview');
    drawer.querySelector<HTMLButtonElement>('.remove')!.click();harness.detectChanges();
    expect(cart.count()).toBe(0);expect(drawer.textContent).toContain('Your cart is empty');
    drawer.querySelector<HTMLButtonElement>('.close')!.click();harness.detectChanges();
    expect(root.querySelector('dialog')).toBeNull();
    expect(root.querySelector('.cart-trigger')?.textContent).toContain('0');
  });
  it('revalidates and preselects the exact SKU chosen on the field',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[summary],nextCursor:null});harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const root=harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    root.querySelector<HTMLButtonElement>('.variant-ball[data-variant-id="1"]')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const drawer=root.querySelector('dialog.shopping-drawer')!;
    expect(drawer.querySelector<HTMLSelectElement>('select')?.value).toBe('1');
    expect(drawer.querySelector<HTMLButtonElement>('.quick-add')?.disabled).toBe(false);
    drawer.querySelector<HTMLButtonElement>('.close')!.click();harness.detectChanges();
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('opens exact quick shop directly from a rear ball on the main lineup',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[summary],nextCursor:null});harness.detectChanges();
    const rearImage={...image,id:image.id.slice(0,-1)+'2',path:image.path.slice(0,-1)+'2',primary:false};
    const assigned={...detail,media:[...detail.media,rearImage],variants:[detail.variants[0],{...detail.variants[1],availability:'in_stock',maxOrderQuantity:2,media:[{...rearImage,primary:true}]}]};
    http.expectOne(api+'/test-ball?locale=en').flush(assigned);harness.detectChanges();
    const root=harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.rear-ball[data-variant-id="2"]')!.click();harness.detectChanges();
    expect(root.querySelector('.variant-ball')).toBeNull();
    http.expectOne(api+'/test-ball?locale=en').flush(assigned);harness.detectChanges();
    expect(root.querySelector<HTMLSelectElement>('dialog.shopping-drawer select')?.value).toBe('2');
    expect(root.querySelector<HTMLButtonElement>('dialog.shopping-drawer .quick-add')?.disabled).toBe(false);
    root.querySelector<HTMLButtonElement>('dialog.shopping-drawer .close')!.click();harness.detectChanges();
  });
  it('opens localized cart, blocks increases on failed verification, retries, and cancels in-flight requests on close',async()=>{
    const cart=TestBed.inject(StorefrontCart);cart.add(detail,1,1);
    const harness=await RouterTestingHarness.create('/ar/shop-preview');
    http.expectOne(api+'?locale=ar&limit=12').flush({market:'EG',locale:'ar',items:[summary],nextCursor:null});harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=ar').flush(detail);harness.detectChanges();
    const root=harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.cart-trigger')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=ar').flush('Unavailable',{status:503,statusText:'Unavailable'});harness.detectChanges();
    const drawer=root.querySelector('dialog.shopping-drawer')!;
    expect(drawer.getAttribute('dir')).toBe('rtl');
    expect(drawer.querySelector('.line-status')?.textContent).toContain('تعذر التحقق');
    expect(drawer.querySelector<HTMLButtonElement>('.stepper button:last-child')?.disabled).toBe(true);
    expect(drawer.querySelector('[data-subtotal]')?.textContent).toContain('—');
    drawer.querySelector<HTMLButtonElement>('.drawer-body .secondary')!.click();harness.detectChanges();
    const pending=http.expectOne(api+'/test-ball?locale=ar');
    drawer.querySelector<HTMLButtonElement>('.close')!.click();harness.detectChanges();
    expect(pending.cancelled).toBe(true);expect(cart.count()).toBe(1);
  });
});
