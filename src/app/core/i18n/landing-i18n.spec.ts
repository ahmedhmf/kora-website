import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it } from 'vitest';
import { routes } from '../../app.routes';
import { CanonicalUrlService } from '../seo/canonical-url.service';
import { provideLandingTranslations } from './landing-i18n';
import en from './en.json';
import ar from './ar.json';

describe('bilingual landing page', () => {
  afterEach(() => {
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
    document.head.querySelectorAll('link[rel="alternate"][hreflang], link[rel="canonical"], script[data-kora-seo]').forEach((el) => el.remove());
  });

  it('has complete English and Arabic dictionaries', () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    expect(Object.values(ar).every((value) => value.trim().length > 0)).toBe(true);
  });

  it('loads Arabic directly, switches back to English, and clears alternate links on legal pages', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes), provideLandingTranslations()] });
    TestBed.inject(CanonicalUrlService);
    const harness = await RouterTestingHarness.create('/ar');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('كرات المباريات');
    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe('https://korafc.com/ar');
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(3);
    expect(harness.routeNativeElement?.querySelector('.navbar__language')?.getAttribute('href')).toBe('/');
    await harness.navigateByUrl('/#footballs');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('MATCH BALLS');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(3);
    await harness.navigateByUrl('/privacy-policy');
    expect(document.querySelectorAll('link[rel="alternate"][hreflang]')).toHaveLength(0);
    expect(document.documentElement.lang).toBe('en');
  });
});
