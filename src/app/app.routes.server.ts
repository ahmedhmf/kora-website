import { RenderMode, ServerRoute } from '@angular/ssr';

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
  // Hostinger publishes browser files only. Fetch live shop data on the client.
  { path: 'shop', renderMode: RenderMode.Client },
  { path: 'shop/:slug', renderMode: RenderMode.Client },
  { path: 'cart', renderMode: RenderMode.Client },
  { path: 'checkout', renderMode: RenderMode.Client },
  { path: 'order', renderMode: RenderMode.Client },
  // Node SSR environments return a real 404 for unmatched application routes.
  // Static Hostinger hosting handles these via its ErrorDocument instead.
  { path: '**', renderMode: RenderMode.Server, status: 404 },
];
