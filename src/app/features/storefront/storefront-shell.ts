import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { StorefrontLanguage } from './storefront-language';

@Component({
  selector: 'app-storefront-shell',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <div class="store" [attr.lang]="lang.locale()" [attr.dir]="lang.direction()">
      <header class="store-header">
        <a
          routerLink="/"
          class="brand"
          [attr.aria-label]="lang.pick('KORA homepage', 'الصفحة الرئيسية لكورا')"
        >
          <img src="/assets/kora/Logo.svg" alt="KORA" width="121" height="26" />
        </a>
        <nav [attr.aria-label]="lang.pick('Store navigation', 'التنقل في المتجر')">
          <a routerLink="/shop" routerLinkActive="active">{{ lang.pick('Shop', 'المتجر') }}</a>
          <a routerLink="/cart" routerLinkActive="active">{{ lang.pick('Cart', 'السلة') }}</a>
        </nav>
        <div class="language" [attr.aria-label]="lang.pick('Language', 'اللغة')" role="group">
          <button
            type="button"
            lang="en"
            [attr.aria-pressed]="lang.locale() === 'en'"
            (click)="lang.set('en')"
          >
            EN
          </button>
          <button
            type="button"
            lang="ar"
            [attr.aria-pressed]="lang.locale() === 'ar'"
            (click)="lang.set('ar')"
          >
            عربي
          </button>
        </div>
      </header>
      <main class="store-main"><router-outlet /></main>
      <footer>
        <span>© KORA</span>
        <nav [attr.aria-label]="lang.pick('Website information', 'معلومات الموقع')">
          <a routerLink="/">{{ lang.pick('KORA website', 'موقع كورا') }}</a>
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
  private readonly doc = inject(DOCUMENT);
  constructor() {
    const root = this.doc.documentElement;
    const originalLang = root.getAttribute('lang');
    const originalDir = root.getAttribute('dir');
    effect(() => {
      root.setAttribute('lang', this.lang.locale());
      root.setAttribute('dir', this.lang.direction());
    });
    inject(DestroyRef).onDestroy(() => {
      if (originalLang === null) root.removeAttribute('lang');
      else root.setAttribute('lang', originalLang);
      if (originalDir === null) root.removeAttribute('dir');
      else root.setAttribute('dir', originalDir);
    });
  }
}
