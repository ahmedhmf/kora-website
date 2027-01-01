import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const snapshotFile = fileURLToPath(new URL('../src/app/features/storefront/storefront-snapshot.json', import.meta.url));
const origin = 'https://world.korafc.com/api/storefront/v1/products';
const slugValid = s => typeof s === 'string' && s.length <= 120 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s);
const str = (v, max) => { assert.equal(typeof v, 'string'); assert.ok(v.length <= max); return v; };
const flag = v => { assert.equal(typeof v,'boolean'); return v; };
const availability = v => { assert.ok(['in_stock','out_of_stock'].includes(v)); return v; };
const minor = v => { assert.ok(Number.isSafeInteger(v) && v > 0 && v <= 2147483647); return v; };
const price = p => { assert.equal(p.currency,'EGP'); assert.equal(p.minorUnitExponent,2); assert.equal(p.taxInclusive,true); return {currency:'EGP',minorUnitExponent:2,taxInclusive:true}; };
function listing(p) {
  assert.ok(slugValid(p.slug)); assert.equal(p.market,'EG'); assert.ok(['football','handball','lifestyle'].includes(p.category));
  const name = str(p.name, 1000); assert.ok(name.trim());
  return {slug:p.slug,market:'EG',category:p.category,featured:flag(p.featured),name,shortDescription:str(p.shortDescription,10000)};
}
function image(p, slug) {
  assert.match(p.id,/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i);
  assert.equal(p.path,'/storefront/v1/products/'+slug+'/media/'+p.id);
  const dimensions = typeof p.width==='number' && Number.isInteger(p.width) && p.width>=64 && p.width<=2400 &&
    typeof p.height==='number' && Number.isInteger(p.height) && p.height>=64 && p.height<=2400 ? {width:p.width,height:p.height} : {};
  return { id:p.id, alt:str(p.alt,1000), path:p.path, ...dimensions };
}
function rotation(r,slug) {
  if(!r||typeof r.id!=='string'||! /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(r.id)||r.path!== '/storefront/v1/products/'+slug+'/rotation/'+r.id)return {};
  const {width,height,columns,delays}=r;
  if(!Number.isInteger(width)||width<64||width>384||!Number.isInteger(height)||height<64||height>384||
    !Array.isArray(delays)||delays.length<2||delays.length>180||!delays.every(d=>Number.isInteger(d)&&d>=20&&d<=10000)||
    !Number.isInteger(columns)||columns<1||columns>delays.length||width*columns>2880||height*Math.ceil(delays.length/columns)>2880)return {};
  return {rotation:{id:r.id,path:r.path,width,height,columns,delays}};
}
export function normalizeSummary(p) {
  const minimum=minor(p.price.minAmountMinor), maximum=minor(p.price.maxAmountMinor);
  assert.ok(minimum<=maximum);
  return {...listing(p),...rotation(p.rotation,p.slug),price:{...price(p.price),minAmountMinor:minimum,maxAmountMinor:maximum},availability:availability(p.availability),image:image(p.image,p.slug)};
}
const specificationLabels=JSON.parse(readFileSync(new URL('../src/app/features/storefront/public-specification-labels.json',import.meta.url),'utf8'));
// Ignore absent, invalid or unknown optional specs without blocking a release.
export function normalizeSpecifications(raw,locale) {
  if (!Array.isArray(raw)) return [];
  return Object.entries(specificationLabels).flatMap(([key,text])=>{
    const matches=raw.filter(row=>row && typeof row==='object' && row.key===key);
    if(matches.length!==1)return [];
    const value=matches[0].value;
    if(typeof value!=='string'||value.length>300||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(value)||!value.trim())return [];
    return [{key,label:text[locale],value:value.trim()}];
  });
}
const faqQuestions=JSON.parse(readFileSync(new URL('../src/app/features/storefront/public-faq-questions.json',import.meta.url),'utf8'));
export function normalizeFaqs(raw,locale) {
  if (!Array.isArray(raw)) return [];
  return Object.entries(faqQuestions).flatMap(([key,text])=>{
    const matches=raw.filter(row=>row && typeof row==='object' && row.key===key);
    if(matches.length!==1)return [];
    const answer=matches[0].answer;
    if(typeof answer!=='string'||answer.length>1000||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(answer)||!answer.trim())return [];
    return [{key,question:text[locale],answer:answer.trim()}];
  });
}
export function normalizeProduct(p,slug,locale) {
  assert.equal(p.slug,slug); assert.equal(p.locale,locale);
  assert.ok(Array.isArray(p.variants)&&p.variants.length>0&&p.variants.length<=250);
  assert.ok(Array.isArray(p.media)&&p.media.length>0&&p.media.length<=100);
  const media=p.media.map(m=>({...image(m,slug),primary:flag(m.primary)}));
  assert.equal(media.filter(m=>m.primary).length,1);
  const variants = p.variants.map(v=>{
    const assigned = [];
    if (Array.isArray(v.media)) for (const reference of v.media.slice(0,media.length)) {
      const match=media.find(m=>m.id===reference?.id && m.path===reference?.path);
      if (match&&!assigned.some(m=>m.id===match.id)) assigned.push({...match,primary:assigned.length===0});
    }
    return {...rotation(v.rotation,slug),productId:minor(v.productId),gtin:typeof v.gtin==='string' && /^[0-9]{8,14}$/.test(v.gtin) ? v.gtin : null,size:v.size===null?null:str(v.size,200),color:v.color===null?null:str(v.color,200),price:{...price(v.price),amountMinor:minor(v.price.amountMinor)},availability:availability(v.availability),...(Number.isInteger(v.maxOrderQuantity)&&v.maxOrderQuantity>=0&&v.maxOrderQuantity<=20?{maxOrderQuantity:v.maxOrderQuantity}:{}),...(assigned.length?{media:assigned}:{})};
  });
  assert.equal(new Set(variants.map(v=>v.productId)).size,variants.length);
  const specifications=normalizeSpecifications(p.specifications,locale);
  const faqs=normalizeFaqs(p.faqs,locale);
  return {...listing(p),...rotation(p.rotation,slug),locale,description:str(p.description,100000),seoTitle:str(p.seoTitle,1000),seoDescription:str(p.seoDescription,10000),...(specifications.length?{specifications}:{}),...(faqs.length?{faqs}:{}),variants,media};
}

export async function collectCatalog(get, locale) {
  let cursor=null; const seen=new Set(), slugs=new Set(), items=[];
  for(let page=0;page<50;page++){
    const q=new URLSearchParams({locale,limit:'24'}); if(cursor!==null)q.set('cursor',cursor);
    const data=await get(origin+'?'+q); assert.equal(data.market,'EG'); assert.equal(data.locale,locale);
    assert.ok(Array.isArray(data.items)&&data.items.length<=24);
    for(const row of data.items){const item=normalizeSummary(row);assert.ok(!slugs.has(item.slug),'Duplicate catalog slug');slugs.add(item.slug);items.push(item);}
    assert.ok(items.length<=250,'Catalog exceeds safe build limit; revise limits before publication');
    cursor=data.nextCursor;
    if(cursor===null)break;
    assert.ok(typeof cursor==='string'&&cursor.length>0&&cursor.length<=160&&!seen.has(cursor),'Invalid or repeated cursor');
    seen.add(cursor);
  }
  assert.equal(cursor,null,'Catalog pagination incomplete');
  const products=[];
  for(const item of items)products.push(normalizeProduct(await get(origin+'/'+item.slug+'?locale='+locale),item.slug,locale));
  return {items,products};
}
export function fixtureSnapshot(withVariantGallery = false) {
  const id='a0b00000-0000-4000-8000-000000000001',slug='seo-test-fixture';
  const base={slug,market:'EG',category:'football',featured:false};
  const retail={currency:'EGP',minorUnitExponent:2,taxInclusive:true};
  const catalog=locale=>{
    const name=locale==='en'?'SEO test fixture (not for sale)':'منتج اختباري غير مخصص للبيع';
    const img={id,alt:name,width:1600,height:1200,path:'/storefront/v1/products/'+slug+'/media/'+id};
    return {items:[{...base,name,shortDescription:name,price:{...retail,minAmountMinor:149900,maxAmountMinor:149900},availability:'in_stock',image:img}],products:[{...base,name,shortDescription:name,locale,description:name,seoTitle:name+' | KORA',seoDescription:name,specifications:normalizeSpecifications([{key:'construction',value:locale==='en'?'Fixture thermobonded':'ملحومة حرارياً (اختبار)'}],locale),faqs:normalizeFaqs([{key:'cleaning',answer:locale==='en'?'Fixture care answer':'إجابة عناية تجريبية'}],locale),variants:[{productId:1,gtin:'4006381333931',size:'5',color:null,price:{...retail,amountMinor:149900},availability:'in_stock',maxOrderQuantity:20}],media:[{...img,primary:true}]}]};
  };
  const snapshot={source:'fixture',en:catalog('en'),ar:catalog('ar')};
  if (withVariantGallery) for (const locale of ['en','ar']) {
    const product=snapshot[locale].products[0];
    const main=product.media[0];
    const photo=n=>{
      const id='a0b00000-0000-4000-8000-'+String(n).padStart(12,'0');
      return {...main,id,path:'/storefront/v1/products/'+slug+'/media/'+id,primary:false};
    };
    const selected=photo(2), shared=photo(3), side=photo(4);
    product.media.push(selected,shared,side);
    const original=product.variants[0];
    product.variants=[
      {...original,color:'White',availability:'out_of_stock',maxOrderQuantity:0,media:[main]},
      {...original,productId:2,color:'Gold',gtin:null,media:[{...selected,primary:true},side]},
      {...original,productId:3,color:'Blue',gtin:null},
    ];
  }
  return snapshot;
}
export async function liveSnapshot(get) {
  const en=await collectCatalog(get,'en'),ar=await collectCatalog(get,'ar');
  assert.ok(en.items.length>0,'Live published catalog is empty; refusing to replace existing release');
  assert.deepEqual(en.products.map(p=>p.slug).sort(),ar.products.map(p=>p.slug).sort(),'Localized catalog differs; retry consistent snapshot');
  const skuMap = catalog => catalog.products.flatMap(p => p.variants.map(v => p.slug+':'+v.productId)).sort();
  assert.deepEqual(skuMap(en), skuMap(ar), 'Localized SKU catalog differs');
  assert.ok(skuMap(en).length <= 1000, 'Variant catalog exceeds safe static build limit');
  return {source:'live',en,ar};
}
async function request(url) {
  // Respect the ERP's 120/min global rate limit; requests are serial.
  await new Promise(resolve=>setTimeout(resolve,650));
  const response=await fetch(url,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.ok(response.ok,'Public catalog request failed: HTTP '+response.status);
  return response.json();
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const mode=process.argv[2];assert.ok(['--live','--fixture'].includes(mode),'Use --live or --fixture');
  const data=mode==='--live'?await liveSnapshot(request):fixtureSnapshot(true);
  writeFileSync(snapshotFile,JSON.stringify(data,null,2)+'\n');
  console.log('Storefront snapshot: '+data.source+'; '+data.en.products.length+' bilingual product(s)');
}
