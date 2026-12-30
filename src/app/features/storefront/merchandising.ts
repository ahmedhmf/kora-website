import {Component,Injectable,afterNextRender,computed,effect,inject,input,output,signal} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {RouterLink} from '@angular/router';
import {StorefrontLanguage} from './storefront-language';
import {STOREFRONT_API_BASE,STOREFRONT_CATALOG_ONLY,mediaUrl} from './storefront-api';
import {StorefrontCart} from './storefront-cart';
import {formatEgp} from './storefront-format';
type Image={path:string;alt:string}|null;
type ComponentItem={slug:string;productId:number;quantity:number;name:string;size:string|null;color:string|null;unitPriceMinor:number;maxOrderQuantity:number;image:Image};
type Bundle={id:number;name:string;description:string;retailMinor:number;priceMinor:number;discountMinor:number;maxSets:number;components:ComponentItem[]};
type Related={slug:string;name:string;image:Image;priceMinor:number;variantCount:number;quickAdd?:ComponentItem};
type Merchandising={enabled:boolean;bundles:Bundle[];related:Related[]};
@Injectable({providedIn:'root'})
export class MerchandisingApi{
 private http=inject(HttpClient);private base=inject(STOREFRONT_API_BASE).replace(/\/+$/,'');
 load(locale:string,slugs:string){return this.http.get<Merchandising>(this.base+'/storefront/v1/merchandising',{params:{locale,slugs},credentials:'omit',withCredentials:false,cache:'no-store',transferCache:false,timeout:12000});}
}
@Component({
 selector:'app-merchandising',imports:[RouterLink],
 template:`
 @if(data();as d){@if(d.bundles.length||d.related.length){
 <section class="merch">
 @if(d.bundles.length){
 <header><span>{{lang.pick('KORA matchday essentials','أساسيات يوم المباراة')}}</span><h2>{{lang.pick('Better together','أفضل معًا')}}</h2></header>
 <div class="grid">@for(b of d.bundles;track b.id){
 <article class="offer"><div class="photos">@for(c of b.components;track c.productId){@if(c.image){<img [src]="photo(c.image)" [alt]="c.image.alt" loading="lazy">}}</div>
 <div class="body"><h3>{{b.name}}</h3>@if(b.description){<p>{{b.description}}</p>}
 <ul>@for(c of b.components;track c.productId){<li>{{c.quantity}} × <a [routerLink]="productPath(c.slug)">{{c.name}}</a> @if(c.size||c.color){<small>({{c.size}} {{c.color}})</small>}</li>}</ul>
 <div class="prices"><del>{{money(b.retailMinor)}}</del><strong>{{money(b.priceMinor)}}</strong><span>{{lang.pick('Save','وفّر')}} {{money(b.discountMinor)}}</span></div>
 <button type="button" (click)="add(b)">{{lang.pick('Add bundle to cart','أضف المجموعة للسلة')}}</button>
 </div></article>}</div>
 <p class="note">{{lang.pick('The best automatic offer is applied at checkout, subject to availability. Offers cannot be combined.','يُطبق أفضل عرض تلقائي عند إتمام الطلب حسب التوفر. لا يمكن الجمع بين العروض.')}}</p>
 
 }
 @if(d.related.length){<header><h2>{{lang.pick('Complete your kit','أكمل تجهيزاتك')}}</h2></header><div class="grid related">
 @for(r of d.related;track r.slug){<article class="offer related-card"><a [routerLink]="productPath(r.slug)">@if(r.image){<img [src]="photo(r.image)" [alt]="r.image.alt" loading="lazy">}</a><div class="body"><h3><a [routerLink]="productPath(r.slug)">{{r.name}}</a></h3><span>{{r.variantCount>1?lang.pick('From ','من '):''}}{{money(r.priceMinor)}}</span><a class="view" [routerLink]="productPath(r.slug)">{{lang.pick('View product','عرض المنتج')}} →</a>@if(r.quickAdd){<button type="button" (click)="addRelated(r.quickAdd)">{{lang.pick('Add to cart','أضف للسلة')}}</button>}</div></article>}
 </div>}
 <p role="status" aria-live="polite">{{message()}}</p></section>}}
 `,
 styles:[`
 :host{display:block}.merch{margin-block:3rem;padding-block:2rem;border-top:1px solid #dfe3e8;color:inherit}header{margin-bottom:1.25rem}header span{font-size:.76rem;letter-spacing:.1em;color:#d13737;text-transform:uppercase;font-weight:700}h2{font-size:clamp(1.6rem,3vw,2.4rem);margin:.35rem 0}h3{font-size:1.15rem;margin:0 0 .4rem}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:1rem}.offer{border:1px solid #dce1e6;border-radius:12px;overflow:hidden;background:#fff;color:#15232f;display:flex;flex-direction:column;text-decoration:none}.photos{display:flex;overflow:hidden;background:#f4f5f6;min-height:120px}.photos img{min-width:0;flex:1;max-width:100%;height:145px;object-fit:contain;mix-blend-mode:multiply}.body{padding:1.1rem;display:flex;flex-direction:column;flex:1;gap:.5rem}.body p,ul{margin:0;font-size:.9rem}.body ul{padding-inline-start:1.2rem}.body a{color:inherit}.prices{display:flex;align-items:center;gap:.65rem;flex-wrap:wrap;margin-top:auto}.prices strong{font-size:1.25rem}.prices span{color:#b52424;font-size:.8rem;font-weight:700}.prices del{color:#697782;font-size:.9rem}button{background:#172d40;color:white;border:0;border-radius:6px;padding:.9rem;font:inherit;font-weight:700;cursor:pointer;margin-top:.4rem}button:focus-visible,a:focus-visible{outline:2px solid #d13737;outline-offset:3px}.note{font-size:.83rem;margin-top:1rem}.related{grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr))}.related-card img{height:160px;width:100%;object-fit:contain;background:#f4f5f6}.view{margin-top:auto;color:#b52424;font-weight:700;font-size:.85rem}header:not(:first-child){margin-top:2rem}
 `]
})
export class MerchandisingPanel{
 readonly slugs=input<string[]>([]);
 readonly premiumPreview=input(false);
 readonly itemsAdded=output<void>();
 productPath(slug:string){return this.premiumPreview()?this.lang.pick('/shop-preview/','/ar/shop-preview/')+slug:this.lang.productPath(slug);}
 readonly lang=inject(StorefrontLanguage);private api=inject(MerchandisingApi);private cart=inject(StorefrontCart);
 private base=inject(STOREFRONT_API_BASE).replace(/\/+$/,'');private catalogOnly=inject(STOREFRONT_CATALOG_ONLY);
 private ready=signal(false);readonly data=signal<Merchandising|null>(null);readonly message=signal('');
 private sources=computed(()=>[...new Set(this.slugs())].sort().slice(0,10).join(','));
 constructor(){afterNextRender(()=>this.ready.set(true));effect(cleanup=>{const locale=this.lang.locale(),slugs=this.sources();if(!this.ready()||this.catalogOnly)return;
 this.data.set(null);this.message.set('');const sub=this.api.load(locale,slugs).subscribe({next:d=>{if(d?.enabled&&Array.isArray(d.bundles)&&Array.isArray(d.related))this.data.set(d);},error:()=>this.data.set(null)});cleanup(()=>sub.unsubscribe());});}
 money(v:number){return formatEgp(v,this.lang.locale());}
 photo(i:NonNullable<Image>){try{return mediaUrl(this.base,i.path);}catch{return '';}}
 add(b:Bundle){this.addItems(b.components,true);}
 addRelated(c:ComponentItem){this.addItems([c],false);}
 private addItems(components:ComponentItem[],bundle:boolean){const result=this.cart.addComponents(components.map(c=>({slug:c.slug,productId:c.productId,quantity:c.quantity,snapshot:{locale:this.lang.locale(),name:c.name,size:c.size,color:c.color,unitPriceMinor:c.unitPriceMinor,maxOrderQuantity:c.maxOrderQuantity,imagePath:c.image?.path??null,imageAlt:c.image?.alt??''}})));
 if(result==='ok')this.itemsAdded.emit();
 this.message.set(result==='ok'?(bundle?this.lang.pick('Bundle added to your cart.','تمت إضافة المجموعة إلى سلتك.'):this.lang.pick('Product added to your cart.','تمت إضافة المنتج إلى سلتك.')):this.lang.pick('Could not add items. Check stock and cart limits.','تعذرت إضافة المنتجات. تحقق من المخزون وحدود السلة.'));}
}
