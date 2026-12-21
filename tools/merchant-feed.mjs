import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotFile } from './storefront-snapshot.mjs';

// Product data is limited to already published storefront fields. No fabricated
// identifiers, reviews, shipping rates or private ERP attributes.
const origin = 'https://korafc.com';
const mediaOrigin = 'https://world.korafc.com/api';
const clean = value => String(value ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/gu, '').trim();
const xml = value => clean(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const limit = (s, n) => [...clean(s)].slice(0,n).join('');
export function validGtin(value) {
  if (typeof value !== 'string' || !/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(value) || /^0+$/.test(value)) return false;
  const digits = [...value].map(Number);
  const check = digits.pop();
  return (10 - digits.reverse().reduce((sum,d,i)=>sum+d*(i%2===0?3:1),0)%10)%10===check;
}

export function merchantRows(snapshot, locale) {
  const catalog = snapshot[locale];
  const rows = [], skipped = [];
  const counts = new Map(), ids = new Map();
  for (const p of catalog.products) for (const v of p.variants) {
    if (validGtin(v.gtin)) counts.set(v.gtin.padStart(14,'0'), (counts.get(v.gtin.padStart(14,'0'))??0)+1);
    ids.set(v.productId, (ids.get(v.productId)??0)+1);
  }
  for (const p of catalog.products) {
    const primary = p.media.find(m=>m.primary);
    const colors = new Set(p.variants.map(v => clean(v.color).toLowerCase()));
    const description = limit(p.description || p.shortDescription, 5000);
    const name = clean(p.name);
    for(const v of p.variants) {
      const reason = !validGtin(v.gtin) ? 'missing or invalid GTIN'
        : counts.get(v.gtin.padStart(14,'0'))!==1 || ids.get(v.productId)!==1 ? 'duplicate GTIN or SKU'
        : !primary || !name || !description ? 'missing name, description or photo'
        : locale==='ar' && (!/\p{Script=Arabic}/u.test(description)) ? 'Arabic description missing'
        : colors.size>1 ? 'color-specific imagery not available'
        : p.variants.length>1 && !clean(v.size) && !clean(v.color) ? 'variant option missing'
        : null;
      if(reason) { skipped.push({id:v.productId,reason}); continue; }
      const canonical = origin + (locale==='ar'?'/ar':'') + '/shop/' + p.slug;
      const link = canonical + '/variant/' + v.productId;
      const options = [v.size && (locale==='ar'?'مقاس ':'Size ')+v.size, v.color].filter(Boolean).join(' - ');
      const suffix = options ? ' - '+options : '';
      // Keep identifying options even when the product title must be shortened.
      const title = limit(name, Math.max(0,150-[...suffix].length)) + suffix;
      if([...title].length>150) { skipped.push({id:v.productId,reason:'variant title too long'}); continue; }
      rows.push({
        id:'kora-'+v.productId,title,description,link,canonical_link:canonical,
        image_link:mediaOrigin+primary.path,availability:v.availability,price:(v.price.amountMinor/100).toFixed(2)+' EGP',
        condition:'new',brand:'KORA',gtin:v.gtin,
        ...(p.variants.length>1?{item_group_id:'kora-'+p.slug}:{}),
        ...(v.size?{size:v.size}:{}),...(v.color?{color:v.color}:{}),
      });
    }
  }
  return {rows,skipped};
}
export function shouldPublishFeed(source, rowCount, enabled) {
  return source === 'live' && rowCount > 0 && enabled === 'true';
}
export function renderFeed(rows) {
  const items = rows.map(row=>'    <item>\n'+Object.entries(row).map(([k,v])=>'      <g:'+k+'>'+xml(v)+'</g:'+k+'>').join('\n')+'\n    </item>').join('\n');
  return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n  <channel>\n    <title>KORA Egypt</title>\n    <link>'+origin+'</link>\n    <description>KORA online shop catalog</description>\n'+items+'\n  </channel>\n</rss>\n';
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const dir=resolve(process.argv[2]??'hostinger-upload');
  const snapshot=JSON.parse(readFileSync(snapshotFile,'utf8'));
  assert.ok(['live','fixture'].includes(snapshot.source));
  if(process.env.MERCHANT_FEEDS_ENABLED!=='true') console.log('Merchant feed publication disabled pending shipping/checkout readiness.');
  for(const locale of ['en','ar']) {
    const file=join(dir,'merchant-'+locale+'.xml');
    const {rows,skipped}=merchantRows(snapshot,locale);
    for(const row of rows) assert.ok(existsSync(join(dir,new URL(row.link).pathname.slice(1),'index.html')), 'Missing merchant landing page: '+row.link);
    // Never publish fixtures or activate feeds before shipping/checkout approval.
    if(!shouldPublishFeed(snapshot.source,rows.length,process.env.MERCHANT_FEEDS_ENABLED)) rmSync(file,{force:true});
    else writeFileSync(file,renderFeed(rows));
    console.log('Merchant '+locale+': '+rows.length+' eligible, '+skipped.length+' excluded'+(snapshot.source==='fixture'?' (test only)':''));
    for(const item of skipped) console.log('Excluded '+item.id+': '+item.reason);
  }
}
