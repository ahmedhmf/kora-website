import { TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { provideLandingTranslations } from '../../../../core/i18n/landing-i18n';
import { FooterSectionComponent } from './footer-section.component';

describe('landing footer verification loading', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('does not request verification on initial render; starts once when the footer approaches or receives focus', async () => {
    let intersection!: IntersectionObserverCallback;
    const disconnect = vi.fn();
    const observe = vi.fn();
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: IntersectionObserverCallback) { intersection = callback; }
      observe = observe;
      disconnect = disconnect;
    });
    const fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ siteKey: 'fixture-key' }),
    });
    vi.stubGlobal('fetch', fetch);
    const remove = vi.fn();
    let widgets = 0;
    const render = vi.fn((_element: HTMLElement, options: { callback: (token: string) => void }): string => {
      options.callback('fixture-token');
      return 'widget-' + ++widgets;
    });
    vi.stubGlobal('turnstile', { render, remove, reset: vi.fn() });
    TestBed.configureTestingModule({ providers: [provideLandingTranslations()] });
    const fixture = TestBed.createComponent(FooterSectionComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(observe).toHaveBeenCalledOnce();
    expect(fetch).not.toHaveBeenCalled();
    const contactButton = fixture.nativeElement.querySelector('.footer__form button') as HTMLButtonElement;
    expect(contactButton.disabled).toBe(true);
    intersection([{ isIntersecting: false } as IntersectionObserverEntry], {} as IntersectionObserver);
    expect(fetch).not.toHaveBeenCalled();
    intersection([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver);
    fixture.nativeElement.querySelector('footer').dispatchEvent(new Event('focusin', { bubbles: true }));
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch.mock.calls[0][0]).toBe('/turnstile-sitekey.php');
    expect(render).toHaveBeenCalledTimes(2);
    expect(contactButton.disabled).toBe(false);
    expect(disconnect).toHaveBeenCalled();
    fixture.destroy();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
