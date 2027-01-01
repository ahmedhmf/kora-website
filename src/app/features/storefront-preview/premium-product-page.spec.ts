import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { provideLandingTranslations } from '../../core/i18n/landing-i18n';
import { CanonicalUrlService } from '../../core/seo/canonical-url.service';
import { STOREFRONT_API_BASE } from '../storefront/storefront-api';
import { CART_STORAGE_KEY, StorefrontCart } from '../storefront/storefront-cart';
import { MerchandisingApi } from '../storefront/merchandising';
import { ProductDetail } from '../storefront/storefront.models';

const api = 'https://test.invalid/api/storefront/v1/products';
const money = {currency:'EGP',minorUnitExponent:2,taxInclusive:true} as const;
const product: ProductDetail = {
  slug:'test-ball',market:'EG',category:'football',featured:false,name:'Test ball',locale:'en',
  shortDescription:'Match ball', description:'Product description',seoTitle:'Test title',seoDescription:'Test description',
  variants:[
    {productId:1,size:'5',color:'Red',price:{...money,amountMinor:319900},availability:'in_stock',maxOrderQuantity:2},
    {productId:2,size:'5',color:'Blue',price:{...money,amountMinor:250000},availability:'in_stock',maxOrderQuantity:1},
    {productId:3,size:'4',color:'Red',price:{...money,amountMinor:200000},availability:'out_of_stock',maxOrderQuantity:0},
  ],
  media:[1,2].map(n=>({id:'aaaaaaaa-0000-4000-8000-00000000000'+n,alt:'Photo '+n,path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-00000000000'+n,primary:n===1,width:800,height:800})),
  specifications:[
    {key:'construction',label:'Ignored label',value:'Thermally bonded'},
    {key:'playingSurface',label:'Ignored label',value:'Natural grass'},
    {key:'ballWeight',label:'Ignored label',value:'430 g'},
    {key:'privateCost',label:'Private',value:'Do not display'},
  ],
};
describe('parallel premium product page',()=>{
  let http:HttpTestingController;
  const proto = HTMLDialogElement.prototype;
  const show = Object.getOwnPropertyDescriptor(proto,'showModal');
  const close = Object.getOwnPropertyDescriptor(proto,'close');
  beforeEach(()=>{
    Object.defineProperty(proto,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
    Object.defineProperty(proto,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
    localStorage.removeItem(CART_STORAGE_KEY);
    localStorage.removeItem('kora.store.locale');
    TestBed.configureTestingModule({providers:[
      provideRouter(routes),provideLandingTranslations(),provideHttpClient(),provideHttpClientTesting(),
      {provide:STOREFRONT_API_BASE,useValue:'https://test.invalid/api'},
      {provide:MerchandisingApi,useValue:{load:()=>of({enabled:true,bundles:[],related:[{slug:'related-ball',name:'Related ball',image:null,priceMinor:90000,variantCount:1}]})}},
    ]});
    http=TestBed.inject(HttpTestingController);
    TestBed.inject(CanonicalUrlService);
  });
  afterEach(()=>{
    if (show) Object.defineProperty(proto,'showModal',show); else Reflect.deleteProperty(proto,'showModal');
    if (close) Object.defineProperty(proto,'close',close); else Reflect.deleteProperty(proto,'close');
    http.verify();localStorage.removeItem(CART_STORAGE_KEY);localStorage.removeItem('kora.store.locale');});
  it('uses live gallery, public specs and stock-aware shared cart without indexing preview',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview/test-ball');
    http.expectOne(api+'/test-ball?locale=en').flush(product);
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toContain('Test ball');
    expect(root.querySelector('.technology-control')?.textContent).toContain('Thermally bonded');
    expect(root.querySelector('.playing-grid')?.textContent).toContain('Natural grass');
    expect(root.querySelector('.technical-grid')?.textContent).toContain('430 g');
    expect(root.textContent).not.toContain('Do not display');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    expect(document.querySelector('script[data-kora-seo]')).toBeNull();
    expect(root.querySelector('.premium-header a[href="/shop/test-ball"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.thumb:last-child')!.click();harness.detectChanges();
    expect(root.querySelector('.main-image img')?.getAttribute('src')).toContain(product.media[1].id);
    const add=root.querySelector<HTMLButtonElement>('.add-cart')!;
    const increase=root.querySelector<HTMLButtonElement>('[aria-label="Increase quantity"]')!;
    increase.click();harness.detectChanges();
    expect(increase.disabled).toBe(true);
    add.click();harness.detectChanges();
    expect(TestBed.inject(StorefrontCart).lines()[0].quantity).toBe(2);
    expect(add.disabled).toBe(true);
    http.expectOne(api+'/test-ball?locale=en').flush(product); harness.detectChanges();
    expect(root.querySelector('.shopping-drawer .cart-row')?.textContent).toContain('Test ball');
    root.querySelector<HTMLButtonElement>('.shopping-drawer .close')!.click(); harness.detectChanges();
    const blue=[...root.querySelectorAll<HTMLButtonElement>('.variant')].find(x=>x.textContent?.includes('Blue'))!;
    blue.click();harness.detectChanges();
    expect(add.disabled).toBe(false);
    expect(root.querySelector('.price')?.textContent).toContain('2,500');
    add.click();harness.detectChanges();
    expect(TestBed.inject(StorefrontCart).lines().map(l=>[l.productId,l.quantity])).toEqual([[1,2],[2,1]]);
    expect(add.disabled).toBe(true);
    http.expectOne(api+'/test-ball?locale=en').flush(product); harness.detectChanges();
    expect(root.querySelectorAll('.shopping-drawer .cart-row')).toHaveLength(2);
    root.querySelector<HTMLButtonElement>('.shopping-drawer .close')!.click(); harness.detectChanges();
  });
  it('switches the complete gallery to the selected SKU and resets the active photo',async()=>{
    const third={...product.media[1],id:'aaaaaaaa-0000-4000-8000-000000000003',path:product.media[1].path.slice(0,-1)+'3'};
    const detail={...product,media:[...product.media,third],variants:[
      {...product.variants[0],media:product.media},
      {...product.variants[1],media:[third]},
      product.variants[2],
    ]};
    const harness=await RouterTestingHarness.create('/shop-preview/test-ball');
    http.expectOne(api+'/test-ball?locale=en').flush(detail);
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    const main=()=>root.querySelector('.main-image img')?.getAttribute('src');
    const select=(name:string)=>{
      [...root.querySelectorAll<HTMLButtonElement>('.variant')].find(x=>x.textContent?.trim()===name)!.click();
      harness.detectChanges();
    };
    expect(root.querySelectorAll('.thumb')).toHaveLength(2);
    root.querySelector<HTMLButtonElement>('.thumb:last-child')!.click();harness.detectChanges();
    expect(main()).toContain(product.media[1].id);
    select('Blue');
    expect(main()).toContain(third.id);
    expect(root.querySelectorAll('.thumb')).toHaveLength(0);
    select('Red');
    expect(main()).toContain(product.media[0].id);
    expect(root.querySelectorAll('.thumb')).toHaveLength(2);
    expect(root.querySelector('.thumbs')?.innerHTML).not.toContain(third.id);
  });
  it('uses Arabic detail, preserves same product on language link, and handles failure/retry',async()=>{
    const harness=await RouterTestingHarness.create('/ar/shop-preview/test-ball');
    http.expectOne(api+'/test-ball?locale=ar').flush('Unavailable',{status:503,statusText:'Unavailable'});
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    expect(root.querySelector('.premium-product')?.getAttribute('dir')).toBe('rtl');
    expect(root.querySelector('[role="alert"]')).not.toBeNull();
    root.querySelector<HTMLButtonElement>('.actions button')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=ar').flush({...product,locale:'ar',name:'كرة تجريبية',variants:product.variants.map(v=>({...v,availability:'out_of_stock',maxOrderQuantity:0}))});
    harness.detectChanges();
    expect(root.querySelector('h1')?.textContent).toContain('كرة تجريبية');
    expect(root.querySelector<HTMLButtonElement>('.add-cart')?.disabled).toBe(true);
    expect(root.querySelector('.language a[lang="en"]')?.getAttribute('href')).toBe('/shop-preview/test-ball');
    expect(root.querySelector('.premium-header a[href="/ar/shop/test-ball"]')).not.toBeNull();
    expect(document.documentElement.lang).toBe('ar');
    await harness.navigateByUrl('/shop-preview/test-ball');
    http.expectOne(api+'/test-ball?locale=en').flush(product); harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('.premium-product')?.getAttribute('dir')).toBe('ltr');
  });
});
