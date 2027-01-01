import { ballLayer, ballLayers, modelBallLayers, variantOptionsLabel } from './arena-pitch';
import { BallRotation, ProductDetail, ProductMedia, ProductSummary, ProductVariant } from '../storefront/storefront.models';

const money={currency:'EGP',minorUnitExponent:2,taxInclusive:true} as const;
const photo=(id:string,primary=false):ProductMedia=>({id,primary,path:'/storefront/v1/products/ball/media/'+id,alt:id});
const rotation=(id:string):BallRotation=>({id,path:'/storefront/v1/products/ball/rotation/'+id,width:64,height:64,columns:2,delays:[100,200]});
const model=photo('model',true),whitePhoto=photo('white'),goldPhoto=photo('gold');
const white:ProductVariant={productId:1,size:'5',color:'White',price:{...money,amountMinor:100},availability:'in_stock',media:[whitePhoto]};
const gold:ProductVariant={...white,productId:2,color:'Gold',media:[goldPhoto],rotation:rotation('gold')};
const blue:ProductVariant={...white,productId:3,color:'Blue',media:[]};
const item:ProductSummary={slug:'ball',market:'EG',category:'football',featured:false,name:'Ball',shortDescription:'',price:{...money,minAmountMinor:100,maxAmountMinor:100},availability:'in_stock',image:whitePhoto,rotation:rotation('legacy')};
const detail:ProductDetail={...item,locale:'en',description:'',seoTitle:'',seoDescription:'',media:[model,whitePhoto,goldPhoto],variants:[white,gold,blue]};
describe('Arena exact variant ball rendering',()=>{
  it('keeps the first SKU static when another SKU or legacy model has a GIF',()=>{
    const front=ballLayer(item,detail,white);
    expect(front.image?.id).toBe('white');expect(front.rotation).toBeUndefined();
    const rear=ballLayers(item,detail);
    expect(rear.map(x=>x.variants[0].productId)).toEqual([2,3]);
    expect(rear[0].rotation?.id).toBe('gold');
    expect(rear[1].rotation).toBeUndefined();expect(rear[1].image?.id).toBe('model');
  });
  it('uses the exact first SKU animation without duplicating it in the rear lineup',()=>{
    const first={...white,rotation:rotation('white')},updated={...detail,variants:[first,gold]};
    expect(ballLayer(item,updated,first).rotation?.id).toBe('white');
    expect(ballLayers(item,updated).map(x=>x.variants[0].productId)).toEqual([2]);
    expect(ballLayer(item,undefined).rotation).toBeUndefined();
  });
});

describe('Arena variant option counts',()=>{
  it('counts unique options even across multiple sizes and unavailable SKUs',()=>{
    const options=[white,gold,{...white,productId:4,size:'4',availability:'out_of_stock' as const},
      {...gold,productId:5,color:' GOLD ',size:'4'}];
    expect(variantOptionsLabel(options,'en')).toBe('2 colours · 2 sizes');
    expect(variantOptionsLabel(options,'ar')).toBe('الألوان: ٢ · المقاسات: ٢');
  });
  it('omits missing dimensions and labels singular options correctly',()=>{
    expect(variantOptionsLabel([white],'en')).toBe('1 colour · 1 size');
    expect(variantOptionsLabel([{...white,color:null}],'en')).toBe('1 size');
    expect(variantOptionsLabel([{...white,size:null,color:'  '}],'en')).toBe('');
    expect(variantOptionsLabel([],'en')).toBe('');
  });
});

describe('Arena colour-only model lineup',()=>{
  it('shows one ball per distinct colour, not per size or SKU',()=>{
    const options=[white,{...white,productId:4,size:'4',color:' WHITE '},gold,
      {...gold,productId:5,size:'4',availability:'out_of_stock' as const},blue];
    const layers=modelBallLayers(item,{...detail,variants:options});
    expect(layers.map(x=>x.key)).toEqual(['white','gold','blue']);
    expect(layers.map(x=>x.variants.map(v=>v.productId))).toEqual([[1,4],[2,5],[3]]);
    expect(layers[1].rotation?.id).toBe('gold');
  });
  it('shows only one ball for size-only variants or a single colour',()=>{
    const sizes=[{...white,color:null},{...white,productId:4,size:'4',color:' '}];
    expect(modelBallLayers(item,{...detail,variants:sizes})).toHaveLength(1);
    expect(ballLayers(item,{...detail,variants:sizes})).toEqual([]);
    expect(modelBallLayers(item,{...detail,variants:[white,{...white,productId:4,size:'4'}]})).toHaveLength(1);
  });
  it('keeps every named colour including unavailable choices and does not add an unspecified colour',()=>{
    const variants=[white,gold,blue,...['Pink','Green','Orange'].map((color,i)=>({...blue,productId:10+i,color,availability:'out_of_stock' as const})),
      {...blue,productId:20,color:null}];
    const layers=modelBallLayers(item,{...detail,variants});
    expect(layers.map(x=>x.key)).toEqual(['white','gold','blue','pink','green','orange']);
    expect(layers[3].variants[0].availability).toBe('out_of_stock');
  });
  it('uses the representative SKU with its own media and never another colour’s assigned photo',()=>{
    const unillustrated={...gold,productId:6,media:[],rotation:undefined};
    const updated={...detail,media:[whitePhoto,goldPhoto],variants:[white,unillustrated,gold,blue]};
    const layers=modelBallLayers(item,updated);
    expect(layers[1].variants[0].productId).toBe(gold.productId);
    expect(layers[1].image?.id).toBe('gold');
    expect(layers[2].image).toBeNull();
    expect(layers[2].rotation).toBeUndefined();
  });
});
