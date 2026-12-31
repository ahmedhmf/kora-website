import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, effect, inject } from '@angular/core';
import { ActivatedRoute, NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { StorefrontLanguage } from './storefront-language';
import { StorefrontSeo } from './storefront-seo';
import { CheckoutSession } from './checkout-session';
import {CustomerAccountApi} from './customer-account-api';
import { StorefrontCart } from './storefront-cart';

@Component({
  selector: 'app-storefront-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  providers: [StorefrontSeo],
  // Prerendered catalog HTML is public, never a browser/cart snapshot. Re-render
  // the shop on the client to load fresh prices, stock and shopper state.
  host: { ngSkipHydration: 'true' },
  template: `
    <div class="store" [class.premium-transaction]="premium" [attr.lang]="lang.locale()" [attr.dir]="lang.direction()">
      <header class="store-header">
        <a
          [routerLink]="lang.locale() === 'ar' ? '/ar' : '/'"
          class="brand"
          [attr.aria-label]="lang.pick('KORA homepage', 'الصفحة الرئيسية لكورا')"
        >
          <img src="/assets/kora/Logo.svg" alt="KORA" width="121" height="26" />
        </a>
        <nav [attr.aria-label]="lang.pick('Store navigation', 'التنقل في المتجر')">
          <a [routerLink]="shopPath()" routerLinkActive="active">{{ premium ? lang.pick('Arena', 'أرينا') : lang.pick('Shop', 'المتجر') }}</a>
          @if (account.enabled()) {<a routerLink="/account" [queryParams]="premium ? {from:'arena'} : null" routerLinkActive="active">{{lang.pick('Account','حسابي')}}</a>}
          <a
            [routerLink]="premium ? '/cart-preview' : '/cart'"
            routerLinkActive="active"
            class="cart-link"
            [attr.aria-label]="
              cart.count() ? lang.pick('Cart, items: ', 'السلة، عدد القطع: ') + cartCount() : null
            "
          >
            {{ lang.pick('Cart', 'السلة') }}
            @if (cart.count()) {
              <span class="cart-count" aria-hidden="true">{{ cartCount() }}</span>
            }
          </a>
          @if (premium) {<a routerLink="/cart">{{ lang.pick('Classic cart', 'السلة الحالية') }}</a>}
        </nav>
        <div class="language" [attr.aria-label]="lang.pick('Language', 'اللغة')" role="group">
          <button
            type="button"
            lang="en"
            [attr.aria-pressed]="lang.locale() === 'en'"
            (click)="switchLanguage('en')"
          >
            EN
          </button>
          <button
            type="button"
            lang="ar"
            [attr.aria-pressed]="lang.locale() === 'ar'"
            (click)="switchLanguage('ar')"
          >
            عربي
          </button>
        </div>
      </header>
      <main class="store-main"><router-outlet /></main>
      <footer>
        <span>© KORA</span>
        <nav [attr.aria-label]="lang.pick('Website information', 'معلومات الموقع')">
          <a [routerLink]="lang.locale() === 'ar' ? '/ar' : '/'">{{ lang.pick('KORA website', 'موقع كورا') }}</a>
          @if (checkout.hasTracking() || checkout.uncertain()) {
            <a routerLink="/order">{{ lang.pick('Track order', 'تتبع الطلب') }}</a>
          }
          <a [routerLink]="lang.pick('/return-policy', '/ar/return-policy')">{{ lang.pick('Returns & warranty', 'الاسترجاع والضمان') }}</a>
          <a [routerLink]="lang.pick('/shipping-policy', '/ar/shipping-policy')">{{ lang.pick('Shipping & delivery', 'الشحن والتوصيل') }}</a>
          <a routerLink="/support">{{lang.pick('Customer support','دعم العملاء')}}</a>
          <a routerLink="/privacy-policy">{{ lang.pick('Privacy policy', 'سياسة الخصوصية') }}</a>
          <a routerLink="/legal-information">{{
            lang.pick('Legal information', 'المعلومات القانونية')
          }}</a>
        </nav>
      </footer>
    </div>
  `,
  styleUrl: './storefront-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorefrontShell {
  protected readonly lang = inject(StorefrontLanguage);
  protected readonly premium = inject(ActivatedRoute).snapshot.data['premiumTransaction'] === true;
  protected shopPath(): string { return this.premium ? this.lang.pick('/shop-preview','/ar/shop-preview') : this.lang.shopPath(); }
  protected readonly account = inject(CustomerAccountApi);
  protected readonly cart = inject(StorefrontCart);
  protected readonly checkout = inject(CheckoutSession);
  protected cartCount(): string {
    return new Intl.NumberFormat(this.lang.locale() === 'ar' ? 'ar-EG' : 'en-EG').format(
      this.cart.count(),
    );
  }
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  protected switchLanguage(locale: 'en' | 'ar'): void {
    const url = this.router.url;
    if (/^\/(?:ar\/)?shop(?:\/|[?#]|$)/.test(url)) {
      const suffix = url.replace(/^\/(?:ar\/)?shop/, '');
      void this.router.navigateByUrl(this.lang.shopPath(locale) + suffix);
    } else {
      this.lang.set(locale);
    }
  }
  constructor() {
    afterNextRender(()=>void this.account.ensure());
    const root = this.doc.documentElement;
    const originalLang = root.getAttribute('lang');
    const originalDir = root.getAttribute('dir');
    const hadStorefrontClass = root.classList.contains('kora-storefront-active');
    root.classList.add('kora-storefront-active');
    const router = inject(Router);
    let path = router.url.split(/[?#]/)[0];
    router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (!(event instanceof NavigationEnd)) return;
      const next = event.urlAfterRedirects.split(/[?#]/)[0];
      // A new storefront page starts at the top; filters and locale switches don't
      // disturb the shopper's position. Never alter the landing page's scroll store.
      if (next !== path) this.doc.scrollingElement?.scrollTo?.({ top: 0, behavior: 'instant' });
      path = next;
    });
    effect(() => {
      root.setAttribute('lang', this.lang.locale());
      root.setAttribute('dir', this.lang.direction());
    });
    inject(DestroyRef).onDestroy(() => {
      if (!hadStorefrontClass) root.classList.remove('kora-storefront-active');
      if (originalLang === null) root.removeAttribute('lang');
      else root.setAttribute('lang', originalLang);
      if (originalDir === null) root.removeAttribute('dir');
      else root.setAttribute('dir', originalDir);
    });
  }
}
