import { readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const origin = 'https://korafc.com';
const publicDirectory = fileURLToPath(new URL('../public/', import.meta.url));

// Explicit release allowlist: only existing, indexable, prerendered pages.
// Keep checkout, unpublished storefront routes, query parameters and API URLs out.
export const publicPaths = Object.freeze([
  "/",
  "/about",
  "/footballs",
  "/handballs",
  "/technology",
  "/privacy-policy",
  "/legal-information"
]);

export function renderSitemap() {
  const entries = publicPaths.map(
    (path) => `  <url>\n    <loc>${origin}${path}</loc>\n  </url>`,
  );
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...entries,
    '</urlset>',
    '',
  ].join('\n');
}

export function checkSitemap(directory, checkPages = false) {
  const actual = readFileSync(join(directory, 'sitemap.xml'), 'utf8');
  if (actual !== renderSitemap()) {
    throw new Error('Sitemap is missing expected URLs or differs from the generated sitemap.');
  }

  const robots = readFileSync(join(directory, 'robots.txt'), 'utf8');
  if (!/^Sitemap:\s*https:\/\/korafc\.com\/sitemap\.xml\s*$/m.test(robots)) {
    throw new Error('robots.txt must reference https://korafc.com/sitemap.xml');
  }

  if (checkPages) {
    for (const path of publicPaths) {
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
  } else if (mode === '--check-package' && directory) {
    checkSitemap(resolve(directory), true);
  } else {
    throw new Error('Usage: node tools/sitemap.mjs [--write | --check | --check-package DIRECTORY]');
  }
  console.log(`SEO sitemap: ${publicPaths.length} URLs (${mode})`);
}
