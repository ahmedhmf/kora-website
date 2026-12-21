import { PrerenderFallback, RenderMode, ServerRoute } from '@angular/ssr';

import snapshot from './features/storefront/storefront-snapshot.json';
import { StorefrontSnapshot } from './features/storefront/storefront-prerender';

const catalog = snapshot as StorefrontSnapshot;
const products = async () => catalog.en.products.map(p => ({ slug: p.slug }));
export const serverRoutes: ServerRoute[] = [
  // The Hostinger ZIP still contains the two language versions of the same landing and two legal pages.
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'ar', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Server, status: 301 },
  { path: 'footballs', renderMode: RenderMode.Server, status: 301 },
  { path: 'handballs', renderMode: RenderMode.Server, status: 301 },
  { path: 'technology', renderMode: RenderMode.Server, status: 301 },
  { path: 'privacy-policy', renderMode: RenderMode.Prerender },
  { path: 'legal-information', renderMode: RenderMode.Prerender },
  // Build-time public catalog snapshot is shared by route enumeration and HTML.
  { path: 'shop', renderMode: RenderMode.Prerender },
  { path: 'ar/shop', renderMode: RenderMode.Prerender },
  { path: 'shop/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: products, fallback: PrerenderFallback.Client },
  { path: 'ar/shop/:slug', renderMode: RenderMode.Prerender, getPrerenderParams: products, fallback: PrerenderFallback.Client },
  { path: 'cart', renderMode: RenderMode.Client },
  { path: 'checkout', renderMode: RenderMode.Client },
  { path: 'order', renderMode: RenderMode.Client },
  // Node SSR environments return a real 404 for unmatched application routes.
  // Static Hostinger hosting handles these via its ErrorDocument instead.
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
