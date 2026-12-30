// Read-only production monitoring. No cookies, credentials, mutations or customer details.
import assert from 'node:assert/strict';
const web='https://korafc.com',api='https://world.korafc.com/api';
async function probe(label,url,check,headers={}){
 const start=performance.now();
 const response=await fetch(url,{headers,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
 assert.equal(response.status,200,label+' HTTP status');
 await check(response);
 console.log(label+' OK ('+Math.round(performance.now()-start)+' ms)');
}
const noStore=r=>assert.match(r.headers.get('cache-control')??'',/\bno-store\b/i);
await probe('Website',web+'/',r=>{assert.match(r.headers.get('content-type')??'',/text\/html/);assert.equal(r.headers.get('x-content-type-options'),'nosniff');});
await probe('Checkout shell',web+'/checkout',r=>{noStore(r);assert.match(r.headers.get('x-robots-tag')??'',/noindex/i);assert.equal(r.headers.get('referrer-policy'),'no-referrer');});
await probe('API readiness',api+'/health/ready',async r=>{noStore(r);assert.deepEqual(await r.json(),{status:'ok'});});
for(const locale of ['en','ar'])await probe('Catalog '+locale,api+'/storefront/v1/products?locale='+locale+'&limit=12',async r=>{
 noStore(r);assert.equal(r.headers.get('access-control-allow-origin'),web);
 assert.equal(r.headers.get('access-control-allow-credentials'),null);
 const page=await r.json();assert.equal(page.locale,locale);assert.ok(Array.isArray(page.items)&&page.items.length>0,'Expected at least one publicly published listing');
},{Origin:web});
await probe('Delivery configuration',api+'/storefront/v1/checkout/governorates',async r=>{
 noStore(r);const d=await r.json();assert.equal(d.country,'EG');assert.ok(d.governorates.length>0,'No active shipping regions');assert.ok(d.paymentMethods.includes('cod'),'COD unavailable');
});
console.log('Read-only production checks passed. No checkout or email was created.');
