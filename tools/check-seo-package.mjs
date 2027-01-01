import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicPaths, storePaths } from './sitemap.mjs';
import { snapshotFile } from './storefront-snapshot.mjs';

const directory = resolve(process.argv[2] ?? 'dist/kora-web-site/browser');

const expectedTitles = {
  '/': 'KORA® | Footballs & Handballs in Egypt',
  '/ar': 'كورا KORA® | كرات قدم وكرات يد في مصر',
  '/privacy-policy': 'Privacy Policy | KORA®',
  '/legal-information': 'Legal Information | KORA®',
  '/return-policy': 'Returns & Manufacturing Warranty | KORA®',
  '/ar/return-policy': 'سياسة الاسترجاع وضمان التصنيع | كورا',
};
const descriptions = new Set();

for (const path of publicPaths) {
  const { window } = new JSDOM(readFileSync(join(directory, path.slice(1), 'index.html'), 'utf8'));
  const canonicals = window.document.querySelectorAll('head link[rel="canonical"]');
  assert.equal(canonicals.length, 1, `Expected exactly one canonical for ${path}`);
  assert.equal(canonicals[0].getAttribute('href'), 'https://korafc.com' + path);
  assert.doesNotMatch(window.document.querySelector('meta[name="robots"]')?.content ?? '', /noindex/i);
  const doc = window.document;
  assert.equal(doc.title, expectedTitles[path]);
  const content = (selector) => {
    const tags = doc.head.querySelectorAll(selector);
    assert.equal(tags.length, 1, `Expected exactly one ${selector} for ${path}`);
    return tags[0].content;
  };
  const description = content('meta[name="description"]');
  assert.ok(description.length > 40);
  assert.ok(!descriptions.has(description), 'Duplicate page description');
  descriptions.add(description);
  assert.equal(content('meta[property="og:title"]'), doc.title);
  assert.equal(content('meta[property="og:description"]'), description);
  assert.equal(content('meta[name="twitter:title"]'), doc.title);
  assert.equal(content('meta[name="twitter:description"]'), description);
  assert.equal(content('meta[property="og:url"]'), 'https://korafc.com' + path);
  const scripts = doc.head.querySelectorAll('script[type="application/ld+json"]');
  if (path === '/' || path === '/ar') {
    const image = content('meta[property="og:image"]');
    assert.equal(image, 'https://korafc.com/assets/kora/Home.webp');
    assert.equal(content('meta[name="twitter:image"]'), image);
    assert.equal(content('meta[name="twitter:card"]'), 'summary_large_image');
    assert.ok(existsSync(join(directory, 'assets/kora/Home.webp')));
    assert.equal(scripts.length, 1);
    const data = JSON.parse(scripts[0].textContent);
    assert.equal(data['@context'], 'https://schema.org');
    const alternate = [...doc.head.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => [link.getAttribute('hreflang'), link.getAttribute('href')]);
    assert.deepEqual(Object.fromEntries(alternate), { en: 'https://korafc.com/', ar: 'https://korafc.com/ar', 'x-default': 'https://korafc.com/' });
    assert.equal(alternate.length, 3);
    const arabic = path === '/ar';
    assert.equal(doc.documentElement.lang, arabic ? 'ar' : 'en');
    assert.equal(doc.documentElement.dir, arabic ? 'rtl' : 'ltr');
    assert.equal(doc.querySelector('h1')?.textContent.trim(), arabic ? 'كرات المباريات' : 'MATCH BALLS');
    assert.match(doc.querySelector('#hero').textContent, arabic ? /كرات قدم ويد للمباريات والتدريب/ : /FOOTBALLS & HANDBALLS FOR MATCHES AND TRAINING/);
    assert.equal(doc.querySelector('script[src*="googletagmanager.com"]'), null, 'Analytics must never load in prerendered HTML');
    assert.ok(doc.querySelector('a.navbar__language[href="' + (arabic ? '/' : '/ar') + '"]'));
    if (arabic) {
      assert.equal(data['@type'], 'WebPage');
      assert.equal(data.inLanguage, 'ar');
      assert.match(doc.querySelector('#footballs').textContent, /مجموعة كرات القدم/);
      assert.match(doc.querySelector('#handball-balls').textContent, /مجموعة كرات اليد/);
      assert.match(doc.querySelector('#contact').textContent, /البريد الإلكتروني/);
      assert.ok(doc.querySelector('.hero__image').getAttribute('alt').includes('كورا'));
    } else {
      assert.deepEqual(data['@graph'].map((node) => node['@type']), ['WebSite', 'Organization', 'Brand']);
      assert.equal(data['@graph'][0].name, 'KORA');
      assert.equal(data['@graph'][1].name, 'Talha Store');
      assert.equal(data['@graph'][2].name, 'KORA');
    }
    assert.ok(existsSync(join(directory, 'assets/kora/Logomark.svg')));
  } else {
    assert.equal(scripts.length, 0);
    if (path.endsWith('/return-policy')) {
      const expected = path.startsWith('/ar/') ? 'ar' : 'en';
      assert.equal(doc.documentElement.lang, expected);
      assert.equal(doc.documentElement.dir, expected === 'ar' ? 'rtl' : 'ltr');
      assert.deepEqual(Object.fromEntries([...doc.head.querySelectorAll('link[hreflang]')].map(l=>[l.getAttribute('hreflang'),l.getAttribute('href')])),{en:'https://korafc.com/return-policy',ar:'https://korafc.com/ar/return-policy','x-default':'https://korafc.com/return-policy'});
      assert.ok(doc.body.textContent.includes('14'));
      assert.ok(doc.body.textContent.includes('30'));
      assert.ok(doc.body.textContent.includes(expected === 'ar' ? 'سنتين' : 'Two-year'));
      assert.equal(doc.querySelector('.policy__language').getAttribute('href'), expected === 'ar' ? '/return-policy' : '/ar/return-policy');
    } else assert.equal(doc.head.querySelectorAll('link[rel="alternate"][hreflang]').length, 0);
    assert.equal(doc.head.querySelector('meta[property="og:image"]'), null);
    assert.equal(doc.head.querySelector('meta[name="twitter:image"]'), null);
  }
  window.close();
}

for(const path of ['/shipping-policy','/ar/shipping-policy']){
  const {window}=new JSDOM(readFileSync(join(directory,path.slice(1),'index.html'),'utf8'));
  const d=window.document;
  assert.equal(d.querySelector('meta[name="robots"]').content,'noindex, follow');
  assert.equal(d.querySelector('link[rel="canonical"]'),null);
  assert.equal(d.documentElement.lang,path.startsWith('/ar/')?'ar':'en');
  assert.match(d.body.textContent,path.startsWith('/ar/')?/لم يتم تأكيد/:/have not yet been confirmed/);
  window.close();
}

assert.ok(statSync(join(directory, 'assets/fonts/noto-sans-arabic-v1/NotoSansArabic.woff2')).size < 360_000);
assert.ok(existsSync(join(directory, 'assets/fonts/noto-sans-arabic-v1/OFL.txt')));
const legacyRedirects = {"about":"identity","footballs":"footballs","handballs":"handball-balls","technology":"dna"};
const homepage = new JSDOM(readFileSync(join(directory, 'index.html'), 'utf8'));
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(homepage.window.document.getElementById(anchor), `Missing homepage section #${anchor}`);
  assert.equal(existsSync(join(directory, path, 'index.html')), false, `Legacy page /${path} should not be prerendered`);
}
const doc = homepage.window.document;
const hero = doc.querySelector('.hero__image');
assert.equal(hero.getAttribute('loading'), 'eager');
assert.equal(hero.getAttribute('fetchpriority'), 'high');
assert.equal(doc.querySelectorAll('img[fetchpriority="high"]').length, 1);
for (const [selector, name, mobile] of [
  ['.hero__image', 'Home', '1'],
  ['.impact__bg-image', '4th', '4'],
  ['.handball-balls__image', '6th', '6'],
]) {
  const img = doc.querySelector(selector);
  assert.ok(img, `Missing ${selector}`);
  const original = join(directory, 'assets/kora', name + '.webp');
  const candidates = img.getAttribute('srcset').split(',').map((entry) => entry.trim().split(/\s+/));
  assert.deepEqual(candidates.map(([, width]) => width), ['1280w', '1920w', '2560w']);
  for (const [url, width] of candidates) {
    const file = join(directory, url.slice(1));
    assert.ok(existsSync(file), `Missing responsive asset ${url}`);
    if (width !== '2560w' || name === 'Home') {
      assert.ok(statSync(file).size < statSync(original).size * 0.6, `Image budget exceeded: ${url}`);
    }
  }
  assert.equal(img.parentElement.querySelector('source').getAttribute('srcset'), '/assets/kora/mobile/' + mobile + '.webp');
  assert.equal(img.getAttribute('width'), '2560');
  assert.equal(img.getAttribute('height'), '1440');
  if (name !== 'Home') assert.equal(img.getAttribute('loading'), 'lazy');
}
const font = doc.querySelector('link[rel="preload"][as="font"]');
assert.equal(font?.getAttribute('href'), '/assets/fonts/chakra-petch-v1/ChakraPetch-Medium.woff2');
assert.equal(doc.querySelector('link[href*="fonts.googleapis.com"]'), null);
for (const style of ['Light', 'Regular', 'Medium', 'SemiBold', 'Bold', 'LightItalic', 'Italic', 'MediumItalic', 'SemiBoldItalic', 'BoldItalic']) {
  const file = join(directory, 'assets/fonts/chakra-petch-v1/ChakraPetch-' + style + '.woff2');
  assert.ok(statSync(file).size < 40_000, `Font budget exceeded: ${style}`);
}
assert.ok(existsSync(join(directory, 'assets/fonts/chakra-petch-v1/OFL.txt')));
assert.equal(doc.querySelector('script[src*="challenges.cloudflare.com"]'), null);
homepage.window.close();

const notFound = new JSDOM(readFileSync(join(directory, '404.html'), 'utf8'));
assert.match(notFound.window.document.querySelector('meta[name="robots"]')?.content ?? '', /noindex/i);
assert.equal(notFound.window.document.querySelector('link[rel="canonical"]'), null);
assert.equal(notFound.window.document.querySelector('h1')?.textContent, 'Page not found');
notFound.window.close();

const shell = new JSDOM(readFileSync(join(directory, 'index.csr.html'), 'utf8'));
assert.equal(shell.window.document.querySelector('link[rel="canonical"]'), null);
assert.equal(shell.window.document.querySelector('script[type="application/ld+json"]'), null);
assert.equal(shell.window.document.querySelector('meta[property="og:url"]'), null);
assert.equal(shell.window.document.querySelectorAll('link[rel="alternate"][hreflang]').length, 0);
shell.window.close();

// Validate independently against the normalized snapshot and the initially selected SKU.
// Do not assume that the model's primary photo is the selected SKU's photo.
function assertProductGallery(d, product, variant, path) {
  const assignedIds = new Set(product.variants.flatMap(v => (v.media ?? []).map(img => img.id)));
  const gallery = variant.media?.length ? variant.media : product.media.filter(img => !assignedIds.has(img.id));
  const main = gallery.find(img => img.primary) ?? gallery[0];
  const url = img => 'https://world.korafc.com/api' + img.path;
  const schema=JSON.parse(d.querySelector('script[data-kora-seo]').textContent);
  assert.deepEqual(schema.image,gallery.map(url),path+' schema image gallery');
  assert.equal(!!d.querySelector('.gallery-navigation'),gallery.length>1,path+' gallery navigation');
  assert.deepEqual([...d.querySelectorAll('.thumb img')].map(img=>img.getAttribute('src')),gallery.length>1?gallery.map(url):[],path+' thumbnails');
  if (!main) {
    assert.equal(d.querySelector('meta[property="og:image"]'),null,path);
    assert.equal(d.querySelector('meta[name="twitter:image"]'),null,path);
    assert.ok(d.querySelector('.main-image .fallback'),path+' image placeholder');
    return;
  }
  const mainUrl=url(main);
  assert.equal(d.querySelector('meta[property="og:image"]')?.content,mainUrl,path+' Open Graph image');
  assert.equal(d.querySelector('meta[name="twitter:image"]')?.content,mainUrl,path+' Twitter image');
  const img=d.querySelector('.main-image img');
  assert.equal(img?.getAttribute('src'),mainUrl,path+' main gallery image');
  assert.ok(img.getAttribute('alt')?.trim(),path);
  assert.equal(img.getAttribute('loading'),'eager',path);
  assert.equal(img.getAttribute('fetchpriority'),'high',path);
  if(main.width&&main.height){
    assert.equal(img.getAttribute('width'),String(main.width),path);
    assert.equal(img.getAttribute('height'),String(main.height),path);
    if(main.width>320)assert.ok(img.getAttribute('srcset').includes(mainUrl+'?w=320 320w'),path);
  }
}

const snapshot=JSON.parse(readFileSync(snapshotFile,'utf8'));
for(const path of storePaths(snapshot)){
  const {window}=new JSDOM(readFileSync(join(directory,path.slice(1),'index.html'),'utf8'));
  const d=window.document;
  const locale=path.startsWith('/ar/')?'ar':'en';
  const suffix=path.replace(/^\/(ar\/)?shop/,'');
  assert.equal(d.documentElement.lang,locale);
  assert.equal(d.documentElement.dir,locale==='ar'?'rtl':'ltr');
  assert.equal(d.querySelectorAll('head link[rel="canonical"]').length,1,path);
  assert.equal(d.querySelector('link[rel="canonical"]').getAttribute('href'),'https://korafc.com'+path);
  assert.doesNotMatch(d.querySelector('meta[name="robots"]').content,/noindex/i);
  assert.deepEqual(Object.fromEntries([...d.querySelectorAll('link[rel="alternate"][hreflang]')].map(l=>[l.getAttribute('hreflang'),l.getAttribute('href')])),{en:'https://korafc.com/shop'+suffix,ar:'https://korafc.com/ar/shop'+suffix,'x-default':'https://korafc.com/shop'+suffix});
  if(suffix){
    const product=snapshot[locale].products.find(p=>p.slug===suffix.slice(1));
    assert.equal(d.querySelector('.product-heading h1').textContent.trim(),product.name);
    assert.equal(d.querySelectorAll('h1').length,1);
    assert.ok(d.querySelector('.purchase-policies a[href="'+(locale==='ar'?'/ar':'')+'/return-policy"]'));
    assert.ok(d.querySelector('.purchase-policies a[href="'+(locale==='ar'?'/ar':'')+'/shipping-policy"]'));
    const schema=JSON.parse(d.querySelector('script[data-kora-seo]').textContent);
    assert.equal(schema['@type'],'Product');
    assert.equal(schema.name,product.name);
    assert.equal(schema.offers.priceCurrency,'EGP');
    const faqs=product.faqs??[];
    assert.equal(!!d.querySelector('.product-faq'),faqs.length>0);
    assert.deepEqual([...d.querySelectorAll('.product-faq details')].map(e=>({key:e.getAttribute('data-faq'),question:e.querySelector('summary').textContent.trim(),answer:e.querySelector('p').textContent.trim()})),faqs);
    const specs=product.specifications??[];
    assert.deepEqual([...d.querySelectorAll('.technical-grid dd')].map(e=>e.textContent.trim()),specs.map(s=>s.value));
    assert.deepEqual(schema.additionalProperty??[],specs.map(s=>({'@type':'PropertyValue',propertyID:s.key,name:s.label,value:s.value})));
    assert.equal(!!d.querySelector('.technical-specifications'),specs.length>0);
    const selected=product.variants.find(v=>v.availability==='in_stock')??product.variants[0];
    assertProductGallery(d,product,selected,path);
  } else {
    const hero=d.querySelector('.hero-art img');
    assert.ok(hero.getAttribute('srcset').includes('4th-1280.webp 1280w'));
    for(const product of snapshot[locale].products) assert.ok(d.querySelector('a[href="'+path+'/'+product.slug+'"]'),'Missing product link '+product.slug);
  }
  window.close();
}
for(const locale of ['en','ar']) for(const product of snapshot[locale].products) for(const variant of product.variants){
  const canonical=(locale==='ar'?'/ar':'')+'/shop/'+product.slug;
  const path=canonical+'/variant/'+variant.productId;
  const {window}=new JSDOM(readFileSync(join(directory,path.slice(1),'index.html'),'utf8'));
  const d=window.document;
  assert.equal(d.documentElement.lang,locale);
  assert.equal(d.querySelector('link[rel="canonical"]').href,'https://korafc.com'+canonical);
  const schema=JSON.parse(d.querySelector('script[data-kora-seo]').textContent);
  assert.equal(schema.offers.price,(variant.price.amountMinor/100).toFixed(2),path);
  assert.equal(schema.offers.availability,'https://schema.org/'+(variant.availability==='in_stock'?'InStock':'OutOfStock'),path);
  assertProductGallery(d,product,variant,path);
  assert.ok(d.querySelector('.price')?.textContent.trim(),path);
  assert.deepEqual([...d.querySelectorAll('.product-faq details p')].map(e=>e.textContent.trim()),(product.faqs??[]).map(f=>f.answer));
  assert.deepEqual(schema.additionalProperty??[],(product.specifications??[]).map(s=>({'@type':'PropertyValue',propertyID:s.key,name:s.label,value:s.value})));
  window.close();
}
assert.ok(existsSync(join(directory,'storefront-fallback.php')));
const htaccess = readFileSync(join(directory, '.htaccess'), 'utf8');
assert.equal(htaccess, readFileSync(new URL('../deploy/hostinger.htaccess', import.meta.url), 'utf8'));
assert.match(htaccess, /^ErrorDocument 404 \/404\.html$/m);
assert.ok(htaccess.includes('max-age=31536000, immutable'));
assert.ok(htaccess.includes('Header set Cache-Control "no-cache"'));
assert.ok(htaccess.includes('AddOutputFilterByType DEFLATE'));
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(htaccess.includes('RewriteRule ^' + path + '(/index\\.html|/)?$ https://korafc.com/#' + anchor + ' [R=301,L,NE,QSD]'), `Missing legacy redirect for /${path}`);
}
console.log('SEO package: landing, localized shop/product HTML, product schema, canonical/hreflang, legacy redirects, 404, storefront fallback, responsive image/font budgets and caching verified.');
