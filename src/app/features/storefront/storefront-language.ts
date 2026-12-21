import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, PLATFORM_ID, signal } from '@angular/core';
import { StoreLocale } from './storefront.models';

@Injectable({ providedIn: 'root' })
export class StorefrontLanguage {
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly current = signal<StoreLocale>(this.initialLocale());
  readonly locale = this.current.asReadonly();
  readonly direction = computed(() => (this.locale() === 'ar' ? 'rtl' : 'ltr'));
  pick(en: string, ar: string): string {
    return this.locale() === 'ar' ? ar : en;
  }
  shopPath(locale: StoreLocale = this.locale()): string { return locale === 'ar' ? '/ar/shop' : '/shop'; }
  productPath(slug: string): string { return this.shopPath() + '/' + slug; }
  set(locale: StoreLocale): void {
    this.current.set(locale);
    if (this.browser) {
      try {
        localStorage.setItem('kora.store.locale', locale);
      } catch {
        /* optional preference */
      }
    }
  }
  private initialLocale(): StoreLocale {
    if (this.browser) {
      try {
        if (localStorage.getItem('kora.store.locale') === 'ar') return 'ar';
      } catch {
        /* disabled storage */
      }
    }
    return 'en';
  }
}
