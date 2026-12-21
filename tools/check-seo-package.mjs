import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicPaths } from './sitemap.mjs';

const directory = resolve(process.argv[2] ?? 'dist/kora-web-site/browser');

const expectedTitles = {
  '/': 'KORA® | Performance Footballs & Handballs in Egypt',
  '/ar': 'كورا KORA® | كرات قدم وكرات يد في مصر',
  '/privacy-policy': 'Privacy Policy | KORA®',
  '/legal-information': 'Legal Information | KORA®',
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
    assert.equal(doc.head.querySelectorAll('link[rel="alternate"][hreflang]').length, 0);
    assert.equal(doc.head.querySelector('meta[property="og:image"]'), null);
    assert.equal(doc.head.querySelector('meta[name="twitter:image"]'), null);
  }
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

const htaccess = readFileSync(join(directory, '.htaccess'), 'utf8');
assert.equal(htaccess, readFileSync(new URL('../deploy/hostinger.htaccess', import.meta.url), 'utf8'));
assert.match(htaccess, /^ErrorDocument 404 \/404\.html$/m);
assert.ok(htaccess.includes('max-age=31536000, immutable'));
assert.ok(htaccess.includes('Header set Cache-Control "no-cache"'));
assert.ok(htaccess.includes('AddOutputFilterByType DEFLATE'));
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(htaccess.includes('RewriteRule ^' + path + '(/index\\.html|/)?$ https://korafc.com/#' + anchor + ' [R=301,L,NE,QSD]'), `Missing legacy redirect for /${path}`);
}
console.log('SEO package: one landing page, legacy redirects, anchors, canonicals, titles, descriptions, social metadata, structured data, 404, storefront shell, responsive image and font budgets, and caching configuration verified.');
