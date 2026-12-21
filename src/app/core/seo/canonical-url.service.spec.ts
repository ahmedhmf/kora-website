import { Meta } from '@angular/platform-browser';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CanonicalUrlService } from './canonical-url.service';
import { HOME_SEO, LEGAL_SEO, NOT_FOUND_SEO, PRIVACY_SEO } from './seo.config';
import { SeoService } from './seo.service';
import { routes } from '../../app.routes';
import { NotFoundPageComponent } from '../../features/not-found/not-found-page.component';

@Component({ standalone: true, template: '<p>Test page</p>' })
class TestPage {}

const publicPaths = ['/', '/ar', '/privacy-policy', '/legal-information', '/return-policy', '/ar/return-policy'];
const legacyRedirects = { about: '/#identity', footballs: '/#footballs', handballs: '/#handball-balls', technology: '/#dna' };
const links = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')];

describe('canonical URLs and missing routes', () => {
  afterEach(() => {
    links().forEach((link) => link.remove());
    document.head.querySelectorAll('script[data-kora-seo]').forEach((script) => script.remove());
  });

  it('opts each published route in and leaves shop and wildcard routes out', () => {
    expect(routes.filter((route) => route.data?.['canonicalPath']).map((route) => route.data!['canonicalPath'])).toEqual(publicPaths);
    for (const [path, destination] of Object.entries(legacyRedirects)) {
      const route = routes.find((entry) => entry.path === path)!;
      expect(route.redirectTo).toBe(destination);
      expect(route.component).toBeUndefined();
    }
    const wildcard = routes.at(-1)!;
    expect(wildcard.path).toBe('**');
    expect(wildcard.component).toBe(NotFoundPageComponent);
    expect(wildcard.redirectTo).toBeUndefined();
  });

  it('writes one clean canonical per navigation, removes duplicates and clears it on non-public routes', async () => {
    const testRoutes: Routes = [
      ...publicPaths.map((path) => ({
        path: path.slice(1), pathMatch: 'full' as const, component: TestPage, data: { canonicalPath: path },
      })),
      ...routes.filter((route) => route.path && Object.hasOwn(legacyRedirects, route.path)),
      { path: 'shop/:slug', component: TestPage },
      { path: '**', component: NotFoundPageComponent },
    ];
    TestBed.configureTestingModule({ providers: [provideRouter(testRoutes)] });
    TestBed.inject(CanonicalUrlService);
    const meta = TestBed.inject(Meta);
    const oldRobots = meta.getTag('name="robots"')?.content;
    meta.updateTag({ name: 'robots', content: 'index, follow' });
    const duplicate = document.createElement('link');
    duplicate.rel = 'canonical';
    duplicate.href = 'https://example.invalid/';
    document.head.append(duplicate, duplicate.cloneNode());
    const harness = await RouterTestingHarness.create('/privacy-policy?utm_source=test#section');
    expect(links().map((link) => link.getAttribute('href'))).toEqual(['https://korafc.com/privacy-policy']);
    await harness.navigateByUrl('/legal-information');
    expect(links().map((link) => link.getAttribute('href'))).toEqual(['https://korafc.com/legal-information']);
    for (const [path, destination] of Object.entries(legacyRedirects)) {
      await harness.navigateByUrl('/' + path);
      expect(TestBed.inject(Router).url).toBe(destination);
      expect(links().map((link) => link.getAttribute('href'))).toEqual(['https://korafc.com/']);
    }
    await harness.navigateByUrl('/shop/example');
    expect(links()).toHaveLength(0);
    await harness.navigateByUrl('/does-not-exist');
    expect(TestBed.inject(Router).url).toBe('/does-not-exist');
    expect(harness.routeNativeElement?.textContent).toContain('Page not found');
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, follow');
    expect(links()).toHaveLength(0);
    await harness.navigateByUrl('/');
    expect(links().map((link) => link.getAttribute('href'))).toEqual(['https://korafc.com/']);
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow');
    if (oldRobots === undefined) meta.removeTag('name="robots"');
    else meta.updateTag({ name: 'robots', content: oldRobots });
  });

  it('switches page metadata without duplicating or leaking homepage schema and social previews', async () => {
    const testRoutes: Routes = [
      { path: '', pathMatch: 'full', component: TestPage, data: { canonicalPath: '/', seo: HOME_SEO } },
      { path: 'privacy-policy', component: TestPage, data: { canonicalPath: '/privacy-policy', seo: PRIVACY_SEO } },
      { path: 'legal-information', component: TestPage, data: { canonicalPath: '/legal-information', seo: LEGAL_SEO } },
      { path: 'shop', component: TestPage },
      { path: '**', component: TestPage, data: { seo: NOT_FOUND_SEO } },
    ];
    TestBed.configureTestingModule({ providers: [provideRouter(testRoutes)] });
    TestBed.inject(CanonicalUrlService);
    const get = (selector: string) => document.head.querySelector<HTMLMetaElement>(selector)?.content;
    const schema = () => document.head.querySelectorAll('script[data-kora-seo]');
    const harness = await RouterTestingHarness.create('/');
    expect(document.title).toBe(HOME_SEO.title);
    expect(get('meta[property="og:url"]')).toBe('https://korafc.com/');
    expect(get('meta[property="og:image"]')).toBe('https://korafc.com/assets/kora/Home.webp');
    expect(get('meta[name="twitter:title"]')).toBe(HOME_SEO.title);
    expect(schema()).toHaveLength(1);
    expect(JSON.parse(schema()[0].textContent!)['@graph'].map((node: { '@type': string }) => node['@type'])).toEqual(['WebSite', 'Organization', 'Brand']);
    await harness.navigateByUrl('/#footballs');
    expect(schema()).toHaveLength(1);
    await harness.navigateByUrl('/privacy-policy');
    expect(document.title).toBe(PRIVACY_SEO.title);
    expect(get('meta[property="og:description"]')).toBe(PRIVACY_SEO.description);
    expect(get('meta[name="twitter:description"]')).toBe(PRIVACY_SEO.description);
    expect(get('meta[property="og:image"]')).toBeUndefined();
    expect(schema()).toHaveLength(0);
    await harness.navigateByUrl('/legal-information');
    expect(document.title).toBe(LEGAL_SEO.title);
    expect(get('meta[property="og:url"]')).toBe('https://korafc.com/legal-information');
    await harness.navigateByUrl('/shop');
    TestBed.inject(SeoService).apply({ title: 'Product | KORA', description: 'Product description', indexable: false });
    expect(document.title).toBe('Product | KORA');
    expect(get('meta[property="og:url"]')).toBeUndefined();
    expect(schema()).toHaveLength(0);
    await harness.navigateByUrl('/missing');
    expect(get('meta[name="robots"]')).toBe('noindex, follow');
    expect(document.title).toBe(NOT_FOUND_SEO.title);
    await harness.navigateByUrl('/');
    expect(get('meta[name="robots"]')).toBe('index, follow, max-image-preview:large');
    expect(document.title).toBe(HOME_SEO.title);
    expect(schema()).toHaveLength(1);
  });
});
