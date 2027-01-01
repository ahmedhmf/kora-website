import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { SeoService } from '../../core/seo/seo.service';
import { StorefrontApi } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductDetail } from './storefront.models';
import { StorefrontSeo } from './storefront-seo';

describe('product SEO variant images', () => {
  it('uses the selected photo with aggregate offers, and omits unrelated photos for an exact unillustrated SKU', () => {
    const apply=vi.fn();
    const prefix='https://world.korafc.com/api';
    TestBed.configureTestingModule({providers:[
      StorefrontSeo,
      {provide:SeoService,useValue:{apply}},
      {provide:StorefrontApi,useValue:{image:(path:string)=>prefix+path}},
      {provide:StorefrontLanguage,useValue:{locale:()=> 'en',productPath:(slug:string)=>'/shop/'+slug,pick:(en:string)=>en}},
    ]});
    const first={id:'a',path:'/storefront/v1/products/ball/media/a',alt:'White ball',primary:true};
    const second={id:'b',path:'/storefront/v1/products/ball/media/b',alt:'Gold ball',primary:false};
    const price={currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:149900} as const;
    const product:ProductDetail={slug:'ball',market:'EG',category:'football',featured:false,name:'Ball',locale:'en',
      shortDescription:'Ball',description:'Ball',seoTitle:'Ball',seoDescription:'Ball',media:[first,second],
      variants:[
        {productId:1,size:'5',color:'White',availability:'out_of_stock',price,media:[first]},
        {productId:2,size:'5',color:'Gold',availability:'in_stock',price,media:[second]},
        {productId:3,size:'5',color:'Blue',availability:'in_stock',price},
      ]};
    const seo=TestBed.inject(StorefrontSeo);
    seo.product(product,product.variants[1]);
    expect(apply.mock.lastCall?.[0].image.absoluteUrl).toBe(prefix+second.path);
    expect(apply.mock.lastCall?.[0].structuredData.image).toEqual([prefix+second.path]);
    expect(apply.mock.lastCall?.[0].structuredData.offers['@type']).toBe('AggregateOffer');
    seo.product(product,product.variants[2],true);
    expect(apply.mock.lastCall?.[0].image).toBeUndefined();
    expect(apply.mock.lastCall?.[0].structuredData.image).toEqual([]);
    expect(apply.mock.lastCall?.[0].structuredData.offers['@type']).toBe('Offer');
  });
});
