import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { CanonicalUrlService } from '../../core/seo/canonical-url.service';
import { provideLandingTranslations } from '../../core/i18n/landing-i18n';
import { STOREFRONT_API_BASE } from '../storefront/storefront-api';
import { ProductDetail, ProductSummary } from '../storefront/storefront.models';

const api = 'https://test.invalid/api/storefront/v1/products';
const item: ProductSummary = {
  slug:'test-ball', market:'EG', category:'football', featured:true, name:'Test ball',
  shortDescription:'Match ball', availability:'in_stock',
  price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,minAmountMinor:319900,maxAmountMinor:319900},
  image:{id:'aaaaaaaa-0000-4000-8000-000000000001',alt:'Test ball',path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-000000000001',width:1200,height:1200},
};
describe('parallel KORA Arena preview', () => {
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({providers:[
      provideRouter(routes), provideLandingTranslations(), provideHttpClient(), provideHttpClientTesting(),
      {provide: STOREFRONT_API_BASE,useValue:'https://test.invalid/api'},
    ]});
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(CanonicalUrlService);
  });
  function flushPreviews(harness: RouterTestingHarness): void {
    for (const request of http.match(req => req.url.startsWith(api+'/'))) {
      const slug=request.request.url.split('/').pop()!;
      request.flush({...item,slug,variants:[],media:[{...item.image,primary:true}]});
    }
    harness.detectChanges();
  }
  afterEach(() => {
    http.verify();
    localStorage.removeItem('kora.store.locale');
  });
  it('renders actual catalog data, premium product links, filters and non-indexable preview metadata', async () => {
    const harness = await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:'next'});
    harness.detectChanges(); flushPreviews(harness);
    const root = harness.routeNativeElement!;
    expect(root.querySelector('h1')?.textContent).toContain('KORA ARENA');
    expect(root.querySelector('app-arena-pitch .scene-intro h1')).not.toBeNull();
    expect(root.querySelector('canvas.pitch-scene')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('.pitch-lines')).not.toBeNull();
    expect(root.querySelector('.pitch-ball')?.getAttribute('href')).toBe('/shop-preview/test-ball');
    expect(root.querySelector('.pitch-photo')?.getAttribute('src')).toBe('/assets/kora/arena-real-pitch.webp');
    expect(root.querySelector('.ball-caption')?.textContent).toContain('3,199');
    expect(root.querySelector('.arena-experience, .spotlight-panel')).toBeNull();
    expect(root.querySelector('.stage .category-nav')).not.toBeNull();
    expect(root.querySelector('.product-grid')).toBeNull();
    expect(root.querySelector('.arena-header a[href="/shop"]')).not.toBeNull();
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    expect(document.querySelector('link[rel="canonical"]')).toBeNull();
    root.querySelector<HTMLButtonElement>('.lineup-next')!.click();
    http.expectOne(api+'?locale=en&limit=12&cursor=next').flush({market:'EG',locale:'en',items:[item,{...item,slug:'second',name:'Second ball'}],nextCursor:null});
    harness.detectChanges(); flushPreviews(harness);
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(2);
    expect(root.querySelector('.lineup-next')?.hasAttribute('disabled')).toBe(true);
    [...root.querySelectorAll<HTMLButtonElement>('.category-nav button')].find(b=>b.textContent?.trim()==='Handball')!.click();
    harness.detectChanges(); flushPreviews(harness);
    http.expectOne(api+'?locale=en&category=handball&limit=12').flush({market:'EG',locale:'en',items:[],nextCursor:null});
    harness.detectChanges(); flushPreviews(harness);
    expect(root.querySelector('.stage-message')?.textContent).toContain('No products found');
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(0);
  });
  it('browses every product on the pitch, including lifestyle and additional cursor pages', async () => {
    const harness = await RouterTestingHarness.create('/shop-preview');
    const entries = Array.from({length: 4}, (_, i) => ({...item, slug:'ball-'+i, name:'Ball '+i, category:i === 3 ? 'lifestyle' : 'football'}));
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:entries,nextCursor:'empty'});
    harness.detectChanges(); flushPreviews(harness);
    const root = harness.routeNativeElement!;
    const next = () => { root.querySelector<HTMLButtonElement>('.lineup-next')!.click(); harness.detectChanges(); flushPreviews(harness); };
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(3);
    next();
    expect(root.querySelector('.pitch-ball')?.getAttribute('href')).toBe('/shop-preview/ball-3');
    next();
    http.expectOne(api+'?locale=en&limit=12&cursor=empty').flush({market:'EG',locale:'en',items:[],nextCursor:'last'});
    harness.detectChanges(); flushPreviews(harness);
    next();
    http.expectOne(api+'?locale=en&limit=12&cursor=last').flush({market:'EG',locale:'en',items:[{...item,slug:'last-ball'}],nextCursor:null});
    harness.detectChanges(); flushPreviews(harness);
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(2);
    expect(root.querySelector('.pitch-ball[href="/shop-preview/last-ball"]')).not.toBeNull();
    expect(root.querySelector('.lineup-next')?.hasAttribute('disabled')).toBe(true);
    root.querySelector<HTMLButtonElement>('.lineup-prev')!.click();
    harness.detectChanges(); flushPreviews(harness);
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(3);
    expect(root.querySelector('.pitch-ball')?.getAttribute('href')).toBe('/shop-preview/ball-0');
  });
  it('layers all distinct colours even when photos are shared, keeps all choices accessible and cancels stale preview requests', async () => {
    const harness = await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
    harness.detectChanges();
    const images = [2,3].map(n => ({...item.image,id:'aaaaaaaa-0000-4000-8000-00000000000'+n,path:item.image.path.slice(0,-1)+n,primary:false}));
    const variants: ProductDetail['variants'] = Array.from({length:5}, (_,i)=>({
      productId:i+10,size:'5',color:'Colour '+i,price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:100000},
      availability:'in_stock',maxOrderQuantity:2,media:i===0?[{...item.image,primary:true}]:i===4?[]:[images[i===3?1:0]],
    }));
    const detail={...item,locale:'en',variants,media:[{...item.image,primary:true},...images]};
    http.expectOne(api+'/test-ball?locale=en').flush(detail);
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    expect(root.querySelectorAll('.rear-ball')).toHaveLength(4);
    expect(root.querySelector('.variants-trigger')?.textContent).toContain('5 colours · 1 size');
    expect(root.querySelector('.rear-ball')?.getAttribute('aria-label')).toContain('Colour 1');
    expect(root.querySelector('.rear-ball[data-variant-id="12"]')?.getAttribute('aria-label')).toContain('Colour 2');
    expect(root.querySelector('.pitch-ball[data-variant-id="10"]')).not.toBeNull();
    expect(root.querySelector('.rear-ball[data-variant-id="10"]')).toBeNull();
    // Even when variants share a photo, the dedicated variant control opens every SKU.
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();
    harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);
    harness.detectChanges();
    expect(root.querySelectorAll('.variant-ball')).toHaveLength(3);
    root.querySelector<HTMLButtonElement>('.variant-back')!.click();
    harness.detectChanges();
    expect(root.querySelectorAll('.rear-ball')).toHaveLength(4);
    root.querySelector<HTMLButtonElement>('.category-nav button:nth-child(2)')!.click();
    harness.detectChanges();
    http.expectOne(api+'?locale=en&category=football&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
    harness.detectChanges();
    const pending=http.expectOne(api+'/test-ball?locale=en');
    root.querySelector<HTMLButtonElement>('.category-nav button:nth-child(3)')!.click();
    harness.detectChanges();
    expect(pending.cancelled).toBe(true);
    http.expectOne(api+'?locale=en&category=handball&limit=12').flush({market:'EG',locale:'en',items:[],nextCursor:null});
    harness.detectChanges();
  });
  it('shows only one home-pitch ball for different sizes and retains all SKU choices',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
    harness.detectChanges();
    const variants: ProductDetail['variants'] = ['3','4','5'].map((size,i)=>({
      productId:i+10,size,color:null,price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:100000},
      availability:'in_stock',maxOrderQuantity:2,
    }));
    const detail={...item,locale:'en',variants,media:[{...item.image,primary:true}]};
    http.expectOne(api+'/test-ball?locale=en').flush(detail);
    harness.detectChanges();
    const root=harness.routeNativeElement!;
    expect(root.querySelectorAll('.pitch-ball')).toHaveLength(1);
    expect(root.querySelectorAll('.rear-ball')).toHaveLength(0);
    expect(root.querySelector('.variants-trigger')?.textContent).toContain('3 sizes');
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    expect(root.querySelectorAll('.variant-ball')).toHaveLength(3);
  });
  it('shows every exact SKU on the pitch, keeps unavailable options visible and returns to the product lineup', async () => {
    const harness = await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
    harness.detectChanges(); flushPreviews(harness);
    const root = harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();
    harness.detectChanges();
    const request = http.expectOne(api+'/test-ball?locale=en');
    const variants: ProductDetail['variants'] = Array.from({length:5}, (_,i)=>({
      productId:i+10,size:String(i+1),color:i%2?'Blue':'Red',price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:100000+i*10000},
      availability:i===2?'out_of_stock':'in_stock',maxOrderQuantity:i===2?0:2,
    }));
    const variantImage={...item.image,id:'aaaaaaaa-0000-4000-8000-000000000003',path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-000000000003',primary:true};
    variants[1].media=[variantImage];
    request.flush({...item,locale:'en',variants,media:[{...item.image,primary:true},{...variantImage,primary:false}]});
    harness.detectChanges();
    expect(root.querySelectorAll('.variant-ball')).toHaveLength(3);
    expect(root.querySelector('.variant-ball[data-variant-id="11"]')?.textContent).toContain('Size 2 · Blue');
    expect(root.querySelector('.variant-ball[data-variant-id="11"]')?.textContent).toContain('1,100');
    expect(root.querySelector('.variant-ball[data-variant-id="11"] img')?.getAttribute('src')).toContain(variantImage.id);
    expect(root.querySelector('.variant-ball[data-variant-id="10"]')?.textContent).toContain('Model photo');
    expect(root.querySelector('.variant-ball[data-variant-id="11"]')?.textContent).not.toContain('Model photo');
    expect(root.querySelector<HTMLButtonElement>('.variant-ball[data-variant-id="12"]')?.disabled).toBe(true);
    expect(root.querySelector('.variant-ball[data-variant-id="12"]')?.textContent).toContain('Out of stock');
    root.querySelector<HTMLButtonElement>('.lineup-next')!.click(); harness.detectChanges();
    expect(root.querySelectorAll('.variant-ball')).toHaveLength(2);
    expect(root.querySelector('.variant-ball[data-variant-id="14"]')).not.toBeNull();
    expect(root.querySelector<HTMLButtonElement>('.lineup-next')?.disabled).toBe(true);
    root.querySelector<HTMLButtonElement>('.variant-back')!.click(); harness.detectChanges();
    expect(root.querySelector('.pitch-ball[href="/shop-preview/test-ball"]')).not.toBeNull();
    expect(root.querySelector('.variant-ball')).toBeNull();
    root.querySelector<HTMLButtonElement>('.variants-trigger')!.click(); harness.detectChanges();
    const pending = http.expectOne(api+'/test-ball?locale=en');
    root.querySelector<HTMLButtonElement>('.variant-back')!.click(); harness.detectChanges();
    expect(pending.cancelled).toBe(true);
  });
  it('opens the read-only viewer from the arena, browses real photos and links to premium product details', async () => {
    // jsdom does not implement native modal methods; Chromium exercises them in the browser suite.
    const proto = HTMLDialogElement.prototype;
    const show = Object.getOwnPropertyDescriptor(proto,'showModal');
    const close = Object.getOwnPropertyDescriptor(proto,'close');
    Object.defineProperty(proto,'showModal',{configurable:true,value:function(this:HTMLDialogElement){this.setAttribute('open','');}});
    Object.defineProperty(proto,'close',{configurable:true,value:function(this:HTMLDialogElement){this.removeAttribute('open');}});
    try {
      const harness = await RouterTestingHarness.create('/shop-preview');
      http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
      harness.detectChanges(); flushPreviews(harness);
      const root = harness.routeNativeElement!;
      root.querySelector<HTMLButtonElement>('.variants-trigger')!.click();
      harness.detectChanges();
      http.expectOne(api+'/test-ball?locale=en').flush({...item,locale:'en',variants:[],media:[{...item.image,primary:true}]});
      harness.detectChanges();
      root.querySelector<HTMLButtonElement>('.variant-toolbar .inspect')!.click();
      harness.detectChanges();
      const request = http.expectOne(api+'/test-ball?locale=en');
      expect(request.request.method).toBe('GET');
      const second = {...item.image,id:'aaaaaaaa-0000-4000-8000-000000000002',path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-000000000002'};
      request.flush({...item,locale:'en',media:[{...item.image,primary:true},{...second,primary:false}]});
      harness.detectChanges();
      const dialog = root.querySelector('dialog')!;
      expect(dialog.open).toBe(true);
      expect(dialog.textContent).toContain('A full 360° view is not available');
      expect(dialog.querySelector('.position')?.textContent?.trim()).toBe('1 / 2');
      dialog.querySelector<HTMLButtonElement>('[aria-label="Next view"]')!.click();
      harness.detectChanges();
      expect(dialog.querySelector('.position')?.textContent?.trim()).toBe('2 / 2');
      expect(dialog.querySelector('.stage img')?.getAttribute('src')).toContain(second.id);
      (dialog.querySelector('.stage') as HTMLElement).dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));
      harness.detectChanges();
      expect(dialog.querySelector('.position')?.textContent?.trim()).toBe('1 / 2');
      expect(dialog.querySelector('footer a')?.getAttribute('href')).toBe('/shop-preview/test-ball');
      dialog.querySelector<HTMLButtonElement>('.close')!.click();
      harness.detectChanges();
      expect(root.querySelector('dialog')).toBeNull();
    } finally {
      if (show) Object.defineProperty(proto,'showModal',show); else Reflect.deleteProperty(proto,'showModal');
      if (close) Object.defineProperty(proto,'close',close); else Reflect.deleteProperty(proto,'close');
    }
  });

  it('cancels a stale locale request and renders Arabic with correct product and classic routes', async () => {
    const harness = await RouterTestingHarness.create('/shop-preview');
    const pending = http.expectOne(api+'?locale=en&limit=12');
    await harness.navigateByUrl('/ar/shop-preview');
    expect(pending.cancelled).toBe(true);
    http.expectOne(api+'?locale=ar&limit=12').flush({market:'EG',locale:'ar',items:[{...item,name:'كرة تجريبية',availability:'out_of_stock'}],nextCursor:null});
    harness.detectChanges(); flushPreviews(harness);
    const root = harness.routeNativeElement!;
    expect(root.querySelector('.arena')?.getAttribute('dir')).toBe('rtl');
    expect(root.querySelector('.pitch-ball')?.getAttribute('href')).toBe('/ar/shop-preview/test-ball');
    expect(root.textContent).toContain('غير متوفر');
    expect(root.querySelector('.arena-header a[href="/ar/shop"]')).not.toBeNull();
    expect(document.documentElement.lang).toBe('ar');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('noindex');
    await harness.navigateByUrl('/');
    expect(document.documentElement.classList.contains('kora-storefront-active')).toBe(false);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('index, follow');
  });
});
