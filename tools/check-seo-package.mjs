import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicPaths } from './sitemap.mjs';

const directory = resolve(process.argv[2] ?? 'dist/kora-web-site/browser');

const expectedTitles = {
  '/': 'KORA® | Performance Footballs & Handballs in Egypt',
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
  if (path === '/') {
    const image = content('meta[property="og:image"]');
    assert.equal(image, 'https://korafc.com/assets/kora/Home.webp');
    assert.equal(content('meta[name="twitter:image"]'), image);
    assert.equal(content('meta[name="twitter:card"]'), 'summary_large_image');
    assert.ok(existsSync(join(directory, 'assets/kora/Home.webp')));
    assert.equal(scripts.length, 1);
    const data = JSON.parse(scripts[0].textContent);
    assert.equal(data['@context'], 'https://schema.org');
    assert.deepEqual(data['@graph'].map((node) => node['@type']), ['WebSite', 'Organization', 'Brand']);
    assert.equal(data['@graph'][0].name, 'KORA');
    assert.equal(data['@graph'][1].name, 'Talha Store');
    assert.equal(data['@graph'][2].name, 'KORA');
    assert.ok(existsSync(join(directory, 'assets/kora/Logomark.svg')));
  } else {
    assert.equal(scripts.length, 0);
    assert.equal(doc.head.querySelector('meta[property="og:image"]'), null);
    assert.equal(doc.head.querySelector('meta[name="twitter:image"]'), null);
  }
  window.close();
}

const legacyRedirects = {"about":"identity","footballs":"footballs","handballs":"handball-balls","technology":"dna"};
const homepage = new JSDOM(readFileSync(join(directory, 'index.html'), 'utf8'));
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(homepage.window.document.getElementById(anchor), `Missing homepage section #${anchor}`);
  assert.equal(existsSync(join(directory, path, 'index.html')), false, `Legacy page /${path} should not be prerendered`);
}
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
shell.window.close();

const htaccess = readFileSync(join(directory, '.htaccess'), 'utf8');
assert.equal(htaccess, readFileSync(new URL('../deploy/hostinger.htaccess', import.meta.url), 'utf8'));
assert.match(htaccess, /^ErrorDocument 404 \/404\.html$/m);
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(htaccess.includes('RewriteRule ^' + path + '(/index\\.html|/)?$ https://korafc.com/#' + anchor + ' [R=301,L,NE,QSD]'), `Missing legacy redirect for /${path}`);
}
console.log('SEO package: one landing page, legacy redirects, anchors, canonicals, titles, descriptions, social metadata, structured data, 404 and storefront shell verified.');
