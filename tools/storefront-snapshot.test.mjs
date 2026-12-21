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
