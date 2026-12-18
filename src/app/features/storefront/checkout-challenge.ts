import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  output,
  PLATFORM_ID,
  signal,
  viewChild,
} from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { storefrontConfig } from './storefront.config';
import { StorefrontLanguage } from './storefront-language';

interface WidgetApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
}
type WidgetWindow = Window & { turnstile?: WidgetApi };
@Component({
  selector: 'app-checkout-challenge',
  template: `
    <div #host [attr.aria-label]="lang.pick('Security verification', 'التحقق الأمني')"></div>
    @if (failed()) {
      <p role="alert">
        {{
          lang.pick('Verification is unavailable. Try again.', 'التحقق غير متاح. حاول مرة أخرى.')
        }}
      </p>
      <button type="button" (click)="load()">
        {{ lang.pick('Retry verification', 'إعادة التحقق') }}
      </button>
    } @else if (loading()) {
      <p role="status">{{ lang.pick('Loading verification…', 'جارٍ تحميل التحقق…') }}</p>
    }
  `,
  styles: [
    'div { max-width:100%; min-height:65px } button { cursor:pointer; padding:.7rem; font:inherit } p { font-size:.9rem }',
  ],
})
export class CheckoutChallenge {
  readonly lang = inject(StorefrontLanguage);
  private readonly doc = inject(DOCUMENT);
  private readonly http = inject(HttpClient);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  readonly token = output<string>();
  readonly failed = signal(false);
  readonly loading = signal(true);
  private widget: string | null = null;
  private destroyed = false;
  constructor() {
    afterNextRender(() => void this.load());
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.remove();
    });
  }
  private get api() {
    return (this.doc.defaultView as WidgetWindow | null)?.turnstile;
  }
  private remove() {
    if (this.widget !== null) this.api?.remove(this.widget);
    this.widget = null;
  }
  async load() {
    if (!this.browser || this.destroyed) return;
    const retry = this.failed();
    this.remove();
    this.token.emit('');
    this.failed.set(false);
    this.loading.set(true);
    try {
      const siteKey =
        storefrontConfig.checkoutTestSiteKey ??
        (
          await firstValueFrom(
            this.http
              .get<{ siteKey: string }>('/checkout-sitekey.php', {
                cache: 'no-store',
                transferCache: false,
              })
              .pipe(timeout(10000)),
          )
        ).siteKey;
      if (!siteKey || typeof siteKey !== 'string') throw Error('Verification unavailable');
      if (!this.api) {
        const url = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
        let script = this.doc.querySelector<HTMLScriptElement>('script[src="' + url + '"]');
        if (!script || retry) {
          script = this.doc.createElement('script');
          script.src = url;
          script.async = true;
          this.doc.head.append(script);
        }
        const start = Date.now();
        while (!this.api && !this.destroyed && Date.now() - start < 12000)
          await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (this.destroyed) return;
      if (!this.api) throw Error('Verification unavailable');
      this.widget = this.api.render(this.host().nativeElement, {
        sitekey: siteKey,
        action: 'kora_checkout',
        language: this.lang.locale(),
        size: 'flexible',
        callback: (value: string) => {
          if (!this.destroyed) this.token.emit(value);
        },
        'expired-callback': () => {
          if (!this.destroyed) {
            this.token.emit('');
            this.failed.set(true);
          }
        },
        'error-callback': () => {
          if (!this.destroyed) {
            this.token.emit('');
            this.failed.set(true);
          }
        },
      });
    } catch {
      if (!this.destroyed) this.failed.set(true);
    } finally {
      if (!this.destroyed) this.loading.set(false);
    }
  }
}
