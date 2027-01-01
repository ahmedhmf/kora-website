// Local-only mock. Never served by Angular or bundled in production.
import { randomBytes, createHash } from 'node:crypto';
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
// Synthetic transparent four-frame sprite and matching first-frame poster.
const rotationAtlas=Buffer.from('UklGRm4BAABXRUJQVlA4TGEBAAAvf8AfECcgECA0yRKkXSCQxLY/xxwCgSScsUed/wDeQQtw1EiSI+0ZALcMTovgDAHLH9V0VbZK5z8R/Xfkto0k2QkEz3acdr4wfRTezaO5Lo/RWLPwCuohvKUrB64ctmbQmiFrB2xzdl6z/zVvTwBLAEsASwBHBEMEQwRDBE0ISQhJCEkIRQxBjLxq5q6ZO6+aG7HkRsyr5EYsuRGfX+M73TceLW3/f3r5/3vP/9x4+ufm8/eGeO/J965478v3znjvzffueO/P3x3xuyd+d8Xvvvjd+bV6v4zmOpxHYy3Ca6iz8IauHLhy2JpBa4asHbDN2Xst/te8PQEsASwBLAEcEQwRDBEMETQhJCEkISQhFDEEMfKqmbtm7rxqbsSSGzGvkhux5EZ8fo3vdN84t7T5/+nl/+89/3Pj6Z+bz98b4r0n37vivS/fO+O9N9+7470/f3fE75743RW/++J35zvxBAA=','base64');
const rotationPoster=Buffer.from('UklGRpQAAABXRUJQVlA4TIgAAAAvP8APEA8wMmM+KPMf8GAT2baTRy6/hC8FaSANKUigzPzw7iXTR/Rfkdu2DXvdtV8hT4zdgc65Sg3OWbU61yjnnEtEWpXBGTCxVwYOg4WjquFE2GpXTsSBhLUoYx2qWI/MuQHZ/7n+D+f/df6f5/9NOXAunBPnxjlyrpwz50494F5wT7g3N4YA','base64');
const rotationFixture=(slug,slot)=>{
  const id='a0b00000-0000-4000-8000-'+String(slot).padStart(12,'0');
  return {id,path:base+'/'+slug+'/rotation/'+id,width:64,height:64,columns:2,delays:[120,160,180,200]};
};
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
    maxOrderQuantity: inStock ? 5 : 0,
    ...(index===1 && i===0 ? {rotation:rotationFixture(slug,110)} : {}),
    ...(index===1 && i===1 ? {media:[(({art,...image})=>({...image,primary:true}))(media[1])],rotation:rotationFixture(slug,111)} : {}),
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
    ...(variants[0].rotation?{rotation:variants[0].rotation}:{}),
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
    ...(summary.rotation?{rotation:summary.rotation}:{}),
    // Synthetic advisor and technology data; not actual KORA product claims.
    specifications: definition.category === 'football' ? [
      {key:'construction',label:'Construction',value:locale==='ar'?'تصنيع تجريبي':'Fixture construction'},
      {key:'outerMaterial',label:'Outer material',value:locale==='ar'?'خامة تجريبية':'Fixture outer material'},
      {key:'foam',label:'Foam',value:locale==='ar'?'توسيد تجريبي':'Fixture cushioning'},
      {key:'bladder',label:'Bladder',value:locale==='ar'?'مثانة تجريبية':'Fixture bladder'},
      {key:'intendedUse',label:'Use',value: index===1 ? (locale==='ar'?'تدريب':'Training') : (locale==='ar'?'مباريات':'Match play')},
      {key:'playingSurface',label:'Surface',value: index===1 ? (locale==='ar'?'عشب صناعي':'Artificial turf') : (locale==='ar'?'عشب طبيعي':'Natural grass')},
    ] : definition.category === 'handball' ? [
      {key:'intendedUse',label:'Use',value:locale==='ar'?'تدريب':'Training'},
      {key:'playingSurface',label:'Surface',value:locale==='ar'?'ملعب داخلي':'Indoor court'},
    ] : [],
    media: media.map(({ art, ...item }) => item),
  };
  return { summary, detail, media };
}

const checkoutEnabled = process.env.KORA_MOCK_CHECKOUT === '1';
const bundlesEnabled = process.env.KORA_MOCK_BUNDLES === '1';
const sessions = new Map();
const checkout = '/storefront/v1/checkout';
const governorates = ['Cairo', 'Giza'];
let nextOrder = 1;
async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 20000) throw Error('Body too large');
  }
  return JSON.parse(raw);
}
function makeQuote(value) {
  if (
    !governorates.includes(value.governorate) ||
    !Array.isArray(value.items) ||
    !value.items.length ||
    value.items.length > 10 ||
    !['en', 'ar'].includes(value.locale)
  )
    throw Error('Invalid quote');
  const ids = new Set();
  const lines = value.items.map(({ slug, productId, quantity }) => {
    const index = Number(slug?.split('-')[1]);
    const detail = definitions[index - 1] && fixture(value.locale, index).detail;
    const variant = detail?.variants.find((v) => v.productId === productId);
    if (
      !detail ||
      detail.slug !== slug ||
      !variant ||
      variant.availability !== 'in_stock' ||
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > variant.maxOrderQuantity ||
      ids.has(productId)
    )
      throw Error('Unavailable SKU');
    ids.add(productId);
    return {
      slug,
      productId,
      quantity,
      name: detail.name,
      size: variant.size,
      color: variant.color,
      unitPriceMinor: variant.price.amountMinor,
      lineTotalMinor: variant.price.amountMinor * quantity,
    };
  });
  if (lines.reduce((sum, l) => sum + l.quantity, 0) > 20) throw Error('Cart limit');
  const subtotalMinor = lines.reduce((sum, l) => sum + l.lineTotalMinor, 0);
  const shippingMinor = value.governorate === 'Cairo' ? 5000 : 6500;
  const sets = bundlesEnabled && value.promotionMode && !value.promotionCode
    ? Math.min(lines.find(l=>l.productId===10)?.quantity??0,lines.find(l=>l.productId===30)?.quantity??0) : 0;
  const discountMinor=sets*1000;
  return {
    country: 'EG',
    ...money,
    governorate: value.governorate,
    lines,
    subtotalMinor,
    ...(value.promotionMode?{discountMinor,promotion:sets?{key:'b:1:1:'+sets,code:null,shippingDiscountMinor:0,bundle:{id:1,nameEn:'Fixture bundle',nameAr:'مجموعة تجريبية',sets,discountMinor}}:null}:{}),
    shippingMinor,
    totalMinor: subtotalMinor + shippingMinor - discountMinor,
  };
}
createServer(async (req, res) => {
  const origin = req.headers.origin;
  if (origin === 'http://localhost:4200' || origin === 'http://127.0.0.1:4200') {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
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
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith(checkout + '/')) {
    if (!checkoutEnabled) return json(404, { message: 'Local checkout disabled' });
    try {
      if (url.pathname === checkout + '/governorates' && req.method === 'GET')
        return json(200, { country: 'EG', governorates, bundlesAvailable:bundlesEnabled, regions: [{value:'Cairo',nameEn:'Cairo',nameAr:'القاهرة'},{value:'Giza',nameEn:'Giza',nameAr:'الجيزة'}] });
      if (url.pathname === checkout + '/quote' && req.method === 'POST')
        return json(200, makeQuote(await body(req)));
      if (url.pathname === checkout + '/session' && req.method === 'POST') {
        const { turnstileToken } = await body(req);
        if (!turnstileToken) return json(400, { message: 'Verification required' });
        // Local fixture only, no real verification or real orders; never use in production.
        const checkoutToken = randomBytes(32).toString('base64url'),
          expiresAt = new Date(Date.now() + 1800000).toISOString();
        sessions.set(checkoutToken, { expiresAt });
        return json(201, { checkoutToken, expiresAt });
      }
      if (url.pathname === checkout + '/order') {
        const session = sessions.get(req.headers.authorization?.replace(/^Bearer /, ''));
        if (!session) return json(404, { message: 'Not found' });
        if (req.method === 'GET')
          return session.order ? json(200, session.order) : json(404, { message: 'Not found' });
        if (req.method === 'POST') {
          const value = await body(req),
            hash = createHash('sha256').update(JSON.stringify(value)).digest('hex');
          if (session.order)
            return hash === session.hash
              ? json(201, session.order)
              : json(409, { message: 'Conflict' });
          if (Date.parse(session.expiresAt) <= Date.now()) return json(404, { message: 'Expired' });
          const q = makeQuote(value);
          if (
            value.paymentMethod !== 'cod' ||
            q.shippingMinor !== value.expectedShippingMinor ||
            (value.promotionMode && (q.discountMinor!==value.expectedDiscountMinor||(q.promotion?.key??null)!==value.expectedPromotionKey)) ||
            q.lines.some(
              (l) =>
                value.items.find((i) => i.productId === l.productId)?.expectedUnitPriceMinor !==
                l.unitPriceMinor,
            )
          )
            return json(409, { message: 'Quote changed' });
          const phoneHash = createHash('sha256').update(String(value.customerPhone)).digest('hex');
          if ([...sessions.values()].some((s) => s.order && s.phoneHash === phoneHash))
            return json(409, { message: 'Active order' });
          const createdAt = new Date().toISOString();
          const { country, governorate, ...amounts } = q;
          session.order = {
            ...amounts,
            orderNumber: 'KORA-' + String(nextOrder++).padStart(7, '0'),
            status: 'confirmed',
            paymentMethod: 'cod',
            paymentStatus: 'pending',
            createdAt,
            trackingExpiresAt: new Date(Date.now() + 90 * 86400000).toISOString(),
            reservationExpiresAt: null,
            shipmentStatus: null,
            courier: null,
            trackingNumber: null,
          };
          session.hash = hash;
          session.phoneHash = phoneHash;
          return json(201, session.order);
        }
      }
      return json(404, { message: 'Not found' });
    } catch {
      return json(409, { message: 'Local fixture rejected request' });
    }
  }
  if (req.method !== 'GET') return json(405, { message: 'Read-only fixture' });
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
    const rotation=[product.detail.rotation,...product.detail.variants.map(v=>v.rotation)].filter(Boolean).find(r=>url.pathname===r.path||url.pathname===r.path+'/poster');
    if(rotation){res.writeHead(200,{'Content-Type':'image/webp'});return res.end(url.pathname.endsWith('/poster')?rotationPoster:rotationAtlas);}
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
  console.log(
    'Local KORA fixture API: http://localhost:3000 (synthetic data only; checkout ' +
      (checkoutEnabled ? 'enabled' : 'disabled') +
      ')',
  ),
);
