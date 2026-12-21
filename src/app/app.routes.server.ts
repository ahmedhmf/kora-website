import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // The Hostinger ZIP still contains the seven public prerendered pages.
  { path: '', renderMode: RenderMode.Prerender },
  { path: 'about', renderMode: RenderMode.Prerender },
  { path: 'footballs', renderMode: RenderMode.Prerender },
  { path: 'handballs', renderMode: RenderMode.Prerender },
  { path: 'technology', renderMode: RenderMode.Prerender },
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
