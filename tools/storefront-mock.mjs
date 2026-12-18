// Local-only mock. Never served by Angular or bundled in production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const id = 'a0b00000-0000-4000-8000-000000000001';
const base = '/storefront/v1/products';
const image = await readFile(new URL('../public/assets/kora/4th.webp', import.meta.url));
const money = { currency: 'EGP', minorUnitExponent: 2, taxInclusive: true };

function fixture(locale, index) {
  const slug = 'fixture-' + index;
  const name = locale === 'ar' ? 'منتج تجريبي ' + index : 'TEST FIXTURE ' + index;
  const media = {
    id,
    alt: locale === 'ar' ? 'صورة تجريبية' : 'Test artwork',
    path: base + '/' + slug + '/media/' + id,
  };
  return {
    slug,
    market: 'EG',
    category: index === 1 ? 'football' : 'handball',
    featured: index === 1,
    name,
    shortDescription: locale === 'ar' ? 'بيانات للاختبار فقط' : 'Local test data only',
    price: { ...money, minAmountMinor: 123450, maxAmountMinor: index === 1 ? 123450 : 150000 },
    availability: index === 1 ? 'in_stock' : 'out_of_stock',
    image: media,
  };
}

createServer((req, res) => {
  const origin = req.headers.origin;
  if (origin === 'http://localhost:4200' || origin === 'http://127.0.0.1:4200') {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  }
  res.setHeader('Cache-Control', 'no-store');
  const json = (status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  };
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  if (req.method !== 'GET') return json(405, { message: 'Read-only fixture' });
  const url = new URL(req.url, 'http://localhost');
  const locale = url.searchParams.get('locale') ?? 'en';
  if (!['en', 'ar'].includes(locale)) return json(400, { message: 'Invalid locale' });
  if (url.pathname === base) {
    const cursor = url.searchParams.get('cursor');
    if (cursor && !['empty-page', 'final-page'].includes(cursor))
      return json(400, { message: 'Invalid cursor' });
    // Deliberately empty intermediate page exercises the v1 pagination contract.
    const all = cursor === 'empty-page' ? [] : [fixture(locale, cursor ? 2 : 1)];
    const items = all.filter(
      (item) =>
        (!url.searchParams.has('category') || item.category === url.searchParams.get('category')) &&
        (!url.searchParams.has('featured') ||
          String(item.featured) === url.searchParams.get('featured')),
    );
    return json(200, {
      market: 'EG',
      locale,
      items,
      nextCursor: cursor === 'final-page' ? null : cursor ? 'final-page' : 'empty-page',
    });
  }
  for (const index of [1, 2]) {
    const product = fixture(locale, index);
    if (url.pathname === product.image.path) {
      res.writeHead(200, { 'Content-Type': 'image/webp' });
      res.end(image);
      return;
    }
    if (url.pathname === base + '/' + product.slug) {
      const { price, image, availability, ...listing } = product;
      return json(200, {
        ...listing,
        locale,
        description: listing.shortDescription,
        seoTitle: listing.name,
        seoDescription: listing.shortDescription,
        variants: [
          {
            productId: index,
            color: null,
            size: null,
            price: { ...money, amountMinor: price.minAmountMinor },
            availability,
          },
        ],
        media: [{ ...image, primary: true }],
      });
    }
  }
  return json(404, { message: 'Not available in local fixture' });
}).listen(3000, 'localhost', () =>
  console.log('Local KORA fixture API: http://localhost:3000 (no checkout or real data)'),
);
