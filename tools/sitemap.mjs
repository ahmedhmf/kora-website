import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotFile } from './storefront-snapshot.mjs';

const origin = 'https://korafc.com';
const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

// Explicit release allowlist: two language versions of one brand landing page and released legal/returns pages. Provisional shipping pages intentionally excluded.
// Keep checkout, unpublished storefront routes, query parameters and API URLs out.
export const publicPaths = Object.freeze([
  "/",
  "/ar",
  "/privacy-policy",
  "/legal-information",
  "/return-policy",
  "/ar/return-policy"
]);

export function storePaths(snapshot) {
  return ['/shop','/ar/shop', ...snapshot.en.products.flatMap(p => ['/shop/'+p.slug,'/ar/shop/'+p.slug])];
}
// Image sitemap entries are limited to actual landing images and approved product
// media in the same validated snapshot used for prerendering. Do not list size
// derivatives, private ERP attachments, transaction pages or noncanonical variants.
const landingImages = [
  '/assets/kora/optimized-v1/Home-1920.webp',
  '/assets/kora/2nd-layers.webp',
  '/assets/kora/3rd.webp',
  '/assets/kora/optimized-v1/4th-1920.webp',
  '/assets/kora/5th.webp',
  '/assets/kora/optimized-v1/6th-1920.webp',
  '/assets/kora/7th-layers.webp',
].map(path=>origin+path);
export function imagePaths(snapshot) {
  const map=new Map([['/',landingImages],['/ar',landingImages]]);
  for(const locale of ['en','ar'])for(const p of snapshot[locale].products){
    const paths=p.media.map(m=>m.path).filter(path=>/^\/storefront\/v1\/products\/[a-z0-9]+(?:-[a-z0-9]+)*\/media\/[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(path)&&path.startsWith('/storefront/v1/products/'+p.slug+'/media/'));
    map.set((locale==='ar'?'/ar':'')+'/shop/'+p.slug,[...new Set(paths)].map(path=>'https://world.korafc.com/api'+path));
  }
  return map;
}
const escapeXml=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function renderSitemap(paths = publicPaths, images = new Map()) {
  const entries = paths.map(
    (path) => `  <url>\n    <loc>${origin}${path}</loc>${(images.get(path)??[]).map(url=>`\n    <image:image><image:loc>${escapeXml(url)}</image:loc></image:image>`).join('')}\n  </url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"'+(images.size?' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"':'')+'>',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function checkSitemap(directory, checkPages = false, paths = publicPaths, images = new Map()) {
  const actual = readFileSync(join(directory, 'sitemap.xml'), 'utf8');
  if (actual !== renderSitemap(paths, images)) {
    throw new Error('Sitemap is missing expected URLs or differs from the generated sitemap.');
  }

  const robots = readFileSync(join(directory, 'robots.txt'), 'utf8');
  if (!/^Sitemap:\s*https:\/\/korafc\.com\/sitemap\.xml\s*$/m.test(robots)) {
    throw new Error('robots.txt must reference https://korafc.com/sitemap.xml');
  }

  if (checkPages) {
    for (const path of paths) {
      const file = join(directory, path.slice(1), 'index.html');
      if (!statSync(file).isFile()) {
        throw new Error(`Missing prerendered page for ${path}: ${file}`);
      }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [mode = '--write', directory] = process.argv.slice(2);
  if (mode === '--write' && directory === undefined) {
    writeFileSync(join(publicDirectory, 'sitemap.xml'), renderSitemap(), 'utf8');
  } else if (mode === '--check' && directory === undefined) {
    checkSitemap(publicDirectory);
  } else if (mode === '--write-store-package' && directory) {
    const snapshot = JSON.parse(readFileSync(snapshotFile,'utf8'));
    writeFileSync(join(resolve(directory),'sitemap.xml'),renderSitemap([...publicPaths,...storePaths(snapshot)],imagePaths(snapshot)),'utf8');
  } else if (mode === '--check-package' && directory) {
    const snapshot = JSON.parse(readFileSync(snapshotFile,'utf8'));
    checkSitemap(resolve(directory), true, [...publicPaths,...storePaths(snapshot)],imagePaths(snapshot));
  } else {
    throw new Error('Usage: node tools/sitemap.mjs [--write | --check | --write-store-package DIRECTORY | --check-package DIRECTORY]');
  }
  console.log(`SEO sitemap: ${mode.includes('package') ? publicPaths.length + storePaths(JSON.parse(readFileSync(snapshotFile,'utf8'))).length : publicPaths.length} URLs (${mode})`);
}
