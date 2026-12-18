// Local-only mock. Never served by Angular or bundled in production.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const base = '/storefront/v1/products';
const money = { currency: 'EGP', minorUnitExponent: 2, taxInclusive: true };
const artworks = new Map(
  await Promise.all(
    ['4th.webp', '6th.webp', '2nd.webp', '7th.webp'].map(async (name) => [
      name,
      await readFile(new URL('../public/assets/kora/' + name, import.meta.url)),
    ]),
  ),
);
const definitions = [
  {
    category: 'football',
    featured: true,
    art: ['4th.webp', '2nd.webp', '7th.webp'],
    variants: [
      ['5', 'White / Red', 123450, true],
      ['5', 'Black', 135000, true],
      ['4', 'White / Red', 110000, false],
      ['4', 'Blue', 119900, true],
      ['3', 'White / Red', 99900, false],
    ],
  },
  {
    category: 'handball',
    featured: false,
    art: ['6th.webp', '7th.webp'],
    variants: [
      ['3', 'Blue / Red', 123450, false],
      ['2', 'Green', 150000, false],
    ],
  },
  {
    category: 'lifestyle',
    featured: false,
    art: ['2nd.webp'],
    variants: [[null, null, 45000, true]],
  },
  {
    category: 'football',
    featured: true,
    art: ['7th.webp', '4th.webp'],
    variants: [['5', null, 189900, true]],
  },
  {
    category: 'handball',
    featured: true,
    art: ['6th.webp'],
    variants: [['2', null, 115000, true]],
  },
];

function fixture(locale, index) {
  const definition = definitions[index - 1];
  const slug = 'fixture-' + index;
  const name = locale === 'ar' ? 'منتج تجريبي ' + index : 'TEST FIXTURE ' + index;
  const description =
    locale === 'ar'
      ? 'بيانات للاختبار فقط. هذه ليست منتجات حقيقية للبيع.'
      : 'Local test data only. This is not a real product for sale.';
  const media = definition.art.map((art, i) => {
    const id = 'a0b00000-0000-4000-8000-' + String(index * 10 + i).padStart(12, '0');
    return {
      id,
      alt: locale === 'ar' ? 'صورة تجريبية ' + (i + 1) : 'Test artwork ' + (i + 1),
      path: base + '/' + slug + '/media/' + id,
      primary: i === 0,
      art,
    };
  });
  const variants = definition.variants.map(([size, color, amountMinor, inStock], i) => ({
    productId: index * 10 + i,
    size,
    color,
    price: { ...money, amountMinor },
    availability: inStock ? 'in_stock' : 'out_of_stock',
  }));
  const amounts = variants.map((v) => v.price.amountMinor);
  const { art, primary, ...image } = media[0];
  const summary = {
    slug,
    market: 'EG',
    category: definition.category,
    featured: definition.featured,
    name,
    shortDescription: description,
    price: { ...money, minAmountMinor: Math.min(...amounts), maxAmountMinor: Math.max(...amounts) },
    availability: variants.some((v) => v.availability === 'in_stock') ? 'in_stock' : 'out_of_stock',
    image,
  };
  const detail = {
    slug,
    market: 'EG',
    category: definition.category,
    featured: definition.featured,
    name,
    shortDescription: description,
    description,
    seoTitle: name + ' | KORA',
    seoDescription: description,
    locale,
    variants,
    media: media.map(({ art, ...item }) => item),
  };
  return { summary, detail, media };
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
  const products = definitions.map((_, i) => fixture(locale, i + 1));
  if (url.pathname === base) {
    const cursor = url.searchParams.get('cursor');
    if (cursor && !['empty-page', 'final-page'].includes(cursor))
      return json(400, { message: 'Invalid cursor' });
    // The sample pages include an empty intermediate page by design.
    const all = cursor === 'empty-page' ? [] : cursor ? products.slice(4) : products.slice(0, 4);
    const items = all
      .map((p) => p.summary)
      .filter(
        (item) =>
          (!url.searchParams.has('category') ||
            item.category === url.searchParams.get('category')) &&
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
  for (const product of products) {
    const media = product.media.find((i) => url.pathname === i.path);
    if (media) {
      res.writeHead(200, { 'Content-Type': 'image/webp' });
      res.end(artworks.get(media.art));
      return;
    }
    if (url.pathname === base + '/' + product.detail.slug) return json(200, product.detail);
  }
  return json(404, { message: 'Not available in local fixture' });
}).listen(3000, 'localhost', () =>
  console.log('Local KORA fixture API: http://localhost:3000 (no checkout or real data)'),
);
