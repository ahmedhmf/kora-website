import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fixtureSnapshot, normalizeProduct, normalizeSummary, liveSnapshot, collectCatalog } from './storefront-snapshot.mjs';
import { renderSitemap, publicPaths, storePaths } from './sitemap.mjs';
const fixture=fixtureSnapshot();
const get=async url=>{
  const u=new URL(url), locale=u.searchParams.get('locale');
  return u.pathname.endsWith('/products')?{market:'EG',locale,items:fixture[locale].items,nextCursor:null}:fixture[locale].products[0];
};
test('generates paired published catalog and product URLs and only exposes public data',async()=>{
  const snapshot=await liveSnapshot(get);
  assert.equal(snapshot.source,'live');
  const xml=renderSitemap([...publicPaths,...storePaths(snapshot)]);
  assert.match(xml,/https:\/\/korafc.com\/ar\/shop\/seo-test-fixture/);
  assert.doesNotMatch(xml,/checkout|cart|\/api\//);
  assert.equal(normalizeSummary({...fixture.en.items[0],privateCost:10}).privateCost,undefined);
  assert.equal(normalizeProduct({...fixture.en.products[0],secret:'x'},'seo-test-fixture','en').secret,undefined);
});
test('preserves only valid optional public specifications in localized snapshots',()=>{
  const product=fixture.ar.products[0];
  const normalized=normalizeProduct({...product,specifications:[{key:'construction',label:'unsafe label',value:'ملحومة حرارياً',supplier:'private'},{key:'supplier',value:'secret'},{key:'foam',value:''},{key:'bladder',value:'x'.repeat(301)}]},product.slug,'ar');
  assert.deepEqual(normalized.specifications,[{key:'construction',label:'طريقة التصنيع',value:'ملحومة حرارياً'}]);
  assert.equal(normalizeProduct({...product,specifications:undefined},product.slug,'ar').specifications,undefined);
});
test('rejects malformed or unavailable catalog data and repeated cursors',async()=>{
  assert.throws(()=>normalizeSummary({...fixture.en.items[0],slug:'../../secret'}));
  await assert.rejects(collectCatalog(async()=>({market:'EG',locale:'en',items:[],nextCursor:'same'}),'en'),/cursor/i);
  await assert.rejects(liveSnapshot(async url=>({market:'EG',locale:new URL(url).searchParams.get('locale'),items:[],nextCursor:null})),/empty/);
  await assert.rejects(liveSnapshot(async()=>{throw Error('offline');}),/offline/);
});

test('preserves curated bilingual FAQ answers and omits malformed, duplicate or unknown topics',()=>{
  const product=fixtureSnapshot().ar.products[0];
  const normalized=normalizeProduct({...product,faqs:[{key:'cleaning',question:'Wrong label',answer:' إجابة تجريبية ',private:'secret'},{key:'resin',answer:'x'.repeat(1001)},{key:' storage',answer:'invalid'},{key:'inflation',answer:'one'},{key:'inflation',answer:'two'},{key:'storage',answer:' '}]},product.slug,'ar');
  assert.deepEqual(normalized.faqs,[{key:'cleaning',question:'كيف أنظف هذه الكرة؟',answer:'إجابة تجريبية'}]);
  assert.equal(normalizeProduct({...product,faqs:undefined},product.slug,'ar').faqs,undefined);
});

test('preserves approved variant photos and rejects foreign or unlisted references',()=>{
  const product=fixture.en.products[0],primary=product.media[0];
  const normalized=normalizeProduct({...product,variants:[{...product.variants[0],media:[{...primary,private:'secret'},{...primary,id:'ffffffff-ffff-4fff-8fff-ffffffffffff'}]}]},product.slug,'en');
  assert.deepEqual(normalized.variants[0].media,[primary]);
  assert.equal(normalizeProduct({...product,variants:[{...product.variants[0],media:[{...primary,path:'/storefront/v1/products/other/media/'+primary.id}]}]},product.slug,'en').variants[0].media,undefined);
});

test('build fixture exercises different default variant and model primary photos',()=>{
  const snap=fixtureSnapshot(true);
  for(const locale of ['en','ar']){
    const product=normalizeProduct(snap[locale].products[0],snap[locale].products[0].slug,locale);
    const selected=product.variants.find(v=>v.availability==='in_stock');
    assert.equal(selected.productId,2);
    assert.notEqual(selected.media[0].id,product.media[0].id);
    assert.equal(selected.media.length,2);
    const assigned=new Set(product.variants.flatMap(v=>(v.media??[]).map(img=>img.id)));
    assert.equal(product.media.filter(img=>!assigned.has(img.id)).length,1);
    assert.equal(product.variants[2].media,undefined);
  }
});
