import { describe, expect, it } from 'vitest';
import { ProductDetail, ProductMedia, ProductVariant } from './storefront.models';
import { assignedMedia, displayMedia, primaryMedia } from './storefront-variant-media';
import { liveSnapshot } from './storefront-cart';

const image=(id:string,primary:boolean):ProductMedia=>({id,primary,alt:'Approved photo '+id,path:'/storefront/v1/products/ball/media/'+id});
const model=image('aaaaaaaa-0000-4000-8000-000000000001',true);
const red=image('aaaaaaaa-0000-4000-8000-000000000002',false);
const side=image('aaaaaaaa-0000-4000-8000-000000000003',false);
const sku:ProductVariant={productId:7,size:'5',color:'Red',availability:'in_stock',maxOrderQuantity:2,price:{currency:'EGP',minorUnitExponent:2,taxInclusive:true,amountMinor:150000}};
const detail:ProductDetail={slug:'ball',market:'EG',category:'football',featured:false,name:'Ball',shortDescription:'',locale:'en',description:'',seoTitle:'',seoDescription:'',media:[model,red,side],variants:[sku]};

describe('approved SKU photos',()=>{
  it('uses the SKU order and canonical metadata, including in the cart',()=>{
    const variant={...sku,media:[{...red,alt:'Untrusted'},side]};
    expect(assignedMedia(detail,variant)).toEqual([{...red,primary:true},side]);
    expect(primaryMedia(displayMedia(detail,variant))?.id).toBe(red.id);
    expect(liveSnapshot(detail,variant)?.imagePath).toBe(red.path);
  });
  it('falls back to shared model photos for missing or foreign assignments and deduplicates',()=>{
    expect(primaryMedia(displayMedia(detail,sku))?.id).toBe(model.id);
    expect(assignedMedia(detail,{...sku,media:[{...red,path:'/storefront/v1/products/other/media/'+red.id}]})).toEqual([]);
    expect(assignedMedia(detail,{...sku,media:[red,red]})).toHaveLength(1);
  });
});

describe('variant gallery isolation',()=>{
  const redSku={...sku,media:[red,side]};
  const blueSku={...sku,productId:8,color:'Blue',media:[]};
  const catalog={...detail,variants:[redSku,blueSku]};
  it('never shows another SKU’s assigned images as fallback',()=>{
    expect(displayMedia(catalog,redSku).map(image=>image.id)).toEqual([red.id,side.id]);
    expect(displayMedia(catalog,blueSku)).toEqual([model]);
    expect(liveSnapshot(catalog,blueSku)?.imagePath).toBe(model.path);
  });
  it('returns no images if every approved photo belongs to another SKU',()=>{
    const allAssigned={...catalog,media:[red,side]};
    expect(displayMedia(allAssigned,blueSku)).toEqual([]);
  });
  it('allows explicit shared assignments and preserves the intentional model-wide viewer',()=>{
    const sharedSku={...blueSku,media:[side]};
    const updated={...catalog,variants:[redSku,sharedSku]};
    expect(displayMedia(updated,sharedSku)).toEqual([{...side,primary:true}]);
    expect(displayMedia(updated)).toEqual(detail.media);
  });
});
