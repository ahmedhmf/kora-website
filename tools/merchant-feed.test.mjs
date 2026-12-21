import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fixtureSnapshot} from './storefront-snapshot.mjs';
import {merchantRows,renderFeed,validGtin,shouldPublishFeed} from './merchant-feed.mjs';
test('exports exact SKU price, availability, GTIN and localized landing URL',()=>{
  const snap=fixtureSnapshot();
  for(const locale of ['en','ar']){
    const {rows,skipped}=merchantRows(snap,locale);
    assert.equal(skipped.length,0);
    assert.equal(rows.length,1);
    assert.equal(rows[0].id,'kora-1');
    assert.equal(rows[0].price,'1499.00 EGP');
    assert.equal(rows[0].availability,'in_stock');
    assert.equal(rows[0].link,'https://korafc.com'+(locale==='ar'?'/ar':'')+'/shop/seo-test-fixture/variant/1');
    assert.equal(rows[0].gtin,'4006381333931');
  }
});
test('checks GTIN checksum, excludes absent, invalid and duplicate identifiers',()=>{
  assert.equal(validGtin('4006381333931'),true);
  assert.equal(validGtin('04006381333931'),true);
  assert.equal(validGtin('4006381333932'),false);
  assert.equal(validGtin(null),false);
  const snap=fixtureSnapshot(), p=snap.en.products[0];
  p.variants.push({...p.variants[0],productId:2,gtin:'04006381333931'});
  assert.equal(merchantRows(snap,'en').rows.length,0);
  p.variants.pop(); p.variants[0].gtin=null;
  assert.equal(merchantRows(snap,'en').rows.length,0);
});
test('excludes color groups without variant-specific media and escapes XML values',()=>{
  const snap=fixtureSnapshot(), p=snap.en.products[0];
  p.name='Test & <tag>';p.variants[0].availability='out_of_stock';
  const xml=renderFeed(merchantRows(snap,'en').rows);
  assert.match(xml,/Test &amp; &lt;tag&gt;/);
  assert.match(xml,/<g:availability>out_of_stock<\/g:availability>/);
  assert.doesNotMatch(xml,/identifier_exists/);
  p.variants.push({...p.variants[0],productId:2,color:'red',gtin:'4006381333948'});
  assert.equal(merchantRows(snap,'en').rows.length,0);
});

test('requires an explicit opt-in and live eligible data before publishing feeds',()=>{
  assert.equal(shouldPublishFeed('live',1,undefined),false);
  assert.equal(shouldPublishFeed('live',1,'false'),false);
  assert.equal(shouldPublishFeed('live',0,'true'),false);
  assert.equal(shouldPublishFeed('fixture',1,'true'),false);
  assert.equal(shouldPublishFeed('live',1,'true'),true);
});
