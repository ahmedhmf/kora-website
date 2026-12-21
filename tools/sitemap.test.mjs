import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { checkSitemap, publicPaths, renderSitemap } from './sitemap.mjs';

const expected = [
  '/', '/ar', '/privacy-policy', '/legal-information', '/return-policy', '/ar/return-policy',
];

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'kora-seo-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  writeFileSync(join(directory, 'sitemap.xml'), renderSitemap());
  writeFileSync(join(directory, 'robots.txt'), 'User-agent: *\nAllow: /\n\nSitemap: https://korafc.com/sitemap.xml\n');
  for (const path of expected) {
    const page = join(directory, path.slice(1));
    mkdirSync(page, { recursive: true });
    writeFileSync(join(page, 'index.html'), '<!doctype html><html></html>');
  }
  return directory;
}

test('sitemap lists the released URLs exactly once on the preferred HTTPS host', () => {
  assert.deepEqual(publicPaths, expected);
  const xml = renderSitemap();
  assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
  assert.ok(xml.includes('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'));
  assert.ok(xml.endsWith('</urlset>\n'));
  const urls = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), (match) => match[1]);
  assert.deepEqual(urls, expected.map((path) => 'https://korafc.com' + path));
  assert.equal(new Set(urls).size, urls.length);
  assert.doesNotMatch(xml, /<lastmod>|<changefreq>|<priority>|shipping-policy/);
});

test('package check accepts the generated sitemap and all released page files', (t) => {
  assert.doesNotThrow(() => checkSitemap(fixture(t), true));
});

test('package check rejects a stale or HTML fallback sitemap', (t) => {
  const directory = fixture(t);
  writeFileSync(join(directory, 'sitemap.xml'), '<html>Homepage</html>');
  assert.throws(() => checkSitemap(directory, true), /differs/);
});

test('package check rejects robots.txt without the sitemap directive', (t) => {
  const directory = fixture(t);
  writeFileSync(join(directory, 'robots.txt'), 'User-agent: *\nAllow: /\n');
  assert.throws(() => checkSitemap(directory, true), /robots\.txt/);
});

test('package check rejects a missing prerendered page', (t) => {
  const directory = fixture(t);
  rmSync(join(directory, 'privacy-policy', 'index.html'));
  assert.throws(() => checkSitemap(directory, true), /ENOENT/);
});
