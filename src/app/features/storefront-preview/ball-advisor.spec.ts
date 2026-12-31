import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach,beforeEach,describe,expect,it } from 'vitest';
import { routes } from '../../app.routes';
import { provideLandingTranslations } from '../../core/i18n/landing-i18n';
import { CanonicalUrlService } from '../../core/seo/canonical-url.service';
import { STOREFRONT_API_BASE,StorefrontApi } from '../storefront/storefront-api';
import { CART_STORAGE_KEY,StorefrontCart } from '../storefront/storefront-cart';
import { ProductDetail,ProductSummary } from '../storefront/storefront.models';
import { advisorOptions,loadAdvisorCatalog,parseAdvisorBudget,recommendBalls } from './ball-advisor-engine';

const api='https://test.invalid/api/storefront/v1/products';
const money={currency:'EGP',minorUnitExponent:2,taxInclusive:true} as const;
const image={id:'aaaaaaaa-0000-4000-8000-000000000001',alt:'Test',path:'/storefront/v1/products/test-ball/media/aaaaaaaa-0000-4000-8000-000000000001'};
const item:ProductSummary={slug:'test-ball',market:'EG',category:'football',featured:false,name:'Test ball',shortDescription:'',availability:'in_stock',price:{...money,minAmountMinor:50000,maxAmountMinor:200000},image};
const detail:ProductDetail={...item,locale:'en',description:'',seoTitle:'',seoDescription:'',media:[{...image,primary:true}],specifications:[
  {key:'intendedUse',label:'Use',value:'Training'},
  {key:'playingSurface',label:'Surface',value:'Artificial turf'},
],variants:[
  {productId:1,size:'5',color:'Red',price:{...money,amountMinor:200000},availability:'in_stock',maxOrderQuantity:2},
  {productId:2,size:'4',color:'Blue',price:{...money,amountMinor:100000},availability:'in_stock',maxOrderQuantity:1},
  {productId:3,size:'5',color:'Black',price:{...money,amountMinor:50000},availability:'out_of_stock',maxOrderQuantity:0},
]};
const any={use:'',surface:'',size:'',budgetMinor:null};
describe('advisor matching',()=>{
  it('requires size and budget on the same available SKU, never the cheaper sold-out SKU',()=>{
    const products=[{item,detail}];
    expect(recommendBalls(products,{...any,size:'5',budgetMinor:100000})).toEqual([]);
    expect(recommendBalls(products,{...any,size:'5',budgetMinor:200000})[0].variant.productId).toBe(1);
    expect(recommendBalls(products,any)[0].variant.productId).toBe(2);
    expect(advisorOptions(products,'size')).toEqual(['4','5']);
  });
  it('uses only explicit published facts, not guessed category/surface or private fields',()=>{
    expect(recommendBalls([{item,detail}],{...any,surface:'artificial turf',use:'Training'})).toHaveLength(1);
    expect(recommendBalls([{item,detail}],{...any,surface:'Natural grass'})).toEqual([]);
    expect(recommendBalls([{item,detail:{...detail,specifications:[]}}],{...any,use:'Training'})).toEqual([]);
    expect(recommendBalls([{item,detail:{...detail,specifications:[]}}],any)).toHaveLength(1);
  });
  it('parses optional whole EGP budgets in both locales',()=>{
    expect(parseAdvisorBudget('')).toBeNull();
    expect(parseAdvisorBudget('١٥٠٠')).toBe(150000);
    expect(parseAdvisorBudget('1500')).toBe(150000);
    for(const invalid of ['-2','0','1.2','1e3','1000001','abc']) expect(parseAdvisorBudget(invalid)).toBeUndefined();
  });
});
describe('P6 Arena advisor',()=>{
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
  it('follows opaque empty pages, checks detail, recommends a specific SKU and revalidates it in quick shop',async()=>{
    const harness=await RouterTestingHarness.create('/shop-preview');
    http.expectOne(api+'?locale=en&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:null});harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const root=harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.advisor-trigger')!.click();harness.detectChanges();
    http.expectNone(api+'?locale=en&category=football&limit=12');
    root.querySelector<HTMLButtonElement>('[data-sport="football"]')!.click();harness.detectChanges();
    http.expectOne(api+'?locale=en&category=football&limit=12').flush({market:'EG',locale:'en',items:[],nextCursor:'empty'});
    http.expectOne(api+'?locale=en&category=football&limit=12&cursor=empty').flush({market:'EG',locale:'en',items:[item],nextCursor:null});
    http.expectOne(api+'/test-ball?locale=en').flush(detail);harness.detectChanges();
    const dialog=root.querySelector('dialog.ball-advisor')!;
    expect(dialog.textContent).toContain('Artificial turf');
    dialog.querySelectorAll<HTMLInputElement>('[name="advisor-use"]')[1].click();harness.detectChanges();
    dialog.querySelector<HTMLButtonElement>('.next')!.click();harness.detectChanges();
    const sizes=dialog.querySelectorAll<HTMLInputElement>('[name="advisor-size"]');
    sizes[2].click();harness.detectChanges(); // size 5
    const budget=dialog.querySelector<HTMLInputElement>('#advisor-budget')!;
    budget.value='1000';budget.dispatchEvent(new Event('input',{bubbles:true}));harness.detectChanges();
    dialog.querySelector<HTMLButtonElement>('.next')!.click();harness.detectChanges();
    expect(dialog.querySelector('.empty')).not.toBeNull();
    dialog.querySelector<HTMLButtonElement>('.back')!.click();harness.detectChanges();
    const newBudget=dialog.querySelector<HTMLInputElement>('#advisor-budget')!;
    newBudget.value='2000';newBudget.dispatchEvent(new Event('input',{bubbles:true}));harness.detectChanges();
    dialog.querySelector<HTMLButtonElement>('.next')!.click();harness.detectChanges();
    expect(dialog.querySelectorAll('.match')).toHaveLength(1);
    expect(dialog.querySelector('.match-info')?.textContent).toContain('2,000');
    dialog.querySelector<HTMLButtonElement>('.match-shop')!.click();harness.detectChanges();
    http.expectOne(api+'/test-ball?locale=en').flush({...detail,variants:[{...detail.variants[0],price:{...money,amountMinor:210000}},...detail.variants.slice(1)]});harness.detectChanges();
    expect(root.querySelector('dialog.ball-advisor')).toBeNull();
    const drawer=root.querySelector('dialog.shopping-drawer')!;
    expect(drawer.querySelector<HTMLSelectElement>('select')?.value).toBe('1');
    expect(drawer.querySelector('[role="alert"]')?.textContent).toContain('price has changed');
    expect(TestBed.inject(StorefrontCart).count()).toBe(0);
    drawer.querySelector<HTMLButtonElement>('.close')!.click();harness.detectChanges();
  });
  it('localizes the advisor and cancels outstanding requests when returning to sport selection',async()=>{
    const harness=await RouterTestingHarness.create('/ar/shop-preview');
    http.expectOne(api+'?locale=ar&limit=12').flush({market:'EG',locale:'ar',items:[],nextCursor:null});harness.detectChanges();
    const root=harness.routeNativeElement!;
    root.querySelector<HTMLButtonElement>('.advisor-trigger')!.click();harness.detectChanges();
    const dialog=root.querySelector('dialog.ball-advisor')!;
    expect(dialog.getAttribute('dir')).toBe('rtl');
    dialog.querySelector<HTMLButtonElement>('[data-sport="handball"]')!.click();harness.detectChanges();
    const pending=http.expectOne(api+'?locale=ar&category=handball&limit=12');
    dialog.querySelector<HTMLButtonElement>('.back')!.click();harness.detectChanges();
    expect(pending.cancelled).toBe(true);
    expect(dialog.querySelector('[data-sport="football"]')).not.toBeNull();
    dialog.querySelector<HTMLButtonElement>('.close')!.click();harness.detectChanges();
    expect(root.querySelector('dialog')).toBeNull();
  });
  it('bounds repeating cursors and reports partial detail failure rather than inventing a match',()=>{
    let result:unknown;
    loadAdvisorCatalog(TestBed.inject(StorefrontApi),'football','en').subscribe(value=>result=value);
    http.expectOne(api+'?locale=en&category=football&limit=12').flush({market:'EG',locale:'en',items:[item],nextCursor:'repeat'});
    http.expectOne(api+'?locale=en&category=football&limit=12&cursor=repeat').flush({market:'EG',locale:'en',items:[item],nextCursor:'repeat'});
    http.expectOne(api+'/test-ball?locale=en').flush('Unavailable',{status:503,statusText:'Unavailable'});
    expect(result).toEqual({products:[],incomplete:true});
  });
});
