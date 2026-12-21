import { Meta } from '@angular/platform-browser';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, Routes } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { CanonicalUrlService } from './canonical-url.service';
import { routes } from '../../app.routes';
import { NotFoundPageComponent } from '../../features/not-found/not-found-page.component';

@Component({ standalone: true, template: '<p>Test page</p>' })
class TestPage {}

const publicPaths = ['/', '/privacy-policy', '/legal-information'];
const legacyRedirects = { about: '/#identity', footballs: '/#footballs', handballs: '/#handball-balls', technology: '/#dna' };
const links = () => [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]')];

describe('canonical URLs and missing routes', () => {
  afterEach(() => links().forEach((link) => link.remove()));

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
});
