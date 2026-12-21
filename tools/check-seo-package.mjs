import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { JSDOM } from 'jsdom';
import { publicPaths } from './sitemap.mjs';

const directory = resolve(process.argv[2] ?? 'dist/kora-web-site/browser');

for (const path of publicPaths) {
  const { window } = new JSDOM(readFileSync(join(directory, path.slice(1), 'index.html'), 'utf8'));
  const canonicals = window.document.querySelectorAll('head link[rel="canonical"]');
  assert.equal(canonicals.length, 1, `Expected exactly one canonical for ${path}`);
  assert.equal(canonicals[0].getAttribute('href'), 'https://korafc.com' + path);
  assert.doesNotMatch(window.document.querySelector('meta[name="robots"]')?.content ?? '', /noindex/i);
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
shell.window.close();

const htaccess = readFileSync(join(directory, '.htaccess'), 'utf8');
assert.equal(htaccess, readFileSync(new URL('../deploy/hostinger.htaccess', import.meta.url), 'utf8'));
assert.match(htaccess, /^ErrorDocument 404 \/404\.html$/m);
for (const [path, anchor] of Object.entries(legacyRedirects)) {
  assert.ok(htaccess.includes('RewriteRule ^' + path + '(/index\\.html|/)?$ https://korafc.com/#' + anchor + ' [R=301,L,NE,QSD]'), `Missing legacy redirect for /${path}`);
}
console.log('SEO package: one landing page, legacy redirects, anchors, canonicals, 404 and storefront shell verified.');
