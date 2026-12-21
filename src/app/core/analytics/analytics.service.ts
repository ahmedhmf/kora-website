import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { DestroyRef, Injectable, InjectionToken, PLATFORM_ID, inject, signal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { GA_MEASUREMENT_ID } from './analytics-config';

export const ANALYTICS_ID = new InjectionToken<string>('KORA analytics ID', {
  providedIn: 'root', factory: () => GA_MEASUREMENT_ID,
});
export const CONSENT_KEY = 'kora.analytics.consent.v1';
type Choice = 'granted' | 'denied';
type GaWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
export interface AnalyticsItem {
  item_id: string;
  item_name?: string;
  item_category?: string;
  item_brand?: string;
  price?: number;
  quantity?: number;
}
type EcommerceEvent = 'view_item' | 'add_to_cart' | 'view_cart' | 'begin_checkout' | 'view_item_list' | 'select_item';

export function safePagePath(url: string): string {
  const path = url.split(/[?#]/, 1)[0].replace(/\/$/, '') || '/';
  return /^(?:\/|\/ar|\/(?:ar\/)?(?:shop(?:\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/variant\/[1-9][0-9]{0,9})?)?|return-policy|shipping-policy)|\/(?:privacy-policy|legal-information|cart|checkout|order))$/.test(path)
    ? path : '/not-found';
}
export function commerceItem(id: number, name: string, priceMinor: number, quantity = 1, category?: string): AnalyticsItem {
  return { item_id: String(id), item_name: name, item_brand: 'KORA', price: priceMinor / 100, quantity, ...(category ? { item_category: category } : {}) };
}
export function ecommerceValue(items: AnalyticsItem[]): number {
  return Math.round(items.reduce((sum, item) => sum + (item.price ?? 0) * (item.quantity ?? 1), 0) * 100) / 100;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router, { optional: true });
  private readonly destroy = inject(DestroyRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly id = inject(ANALYTICS_ID);
  private readonly choiceState = signal<Choice | null>(null);
  readonly choice = this.choiceState.asReadonly();
  private readonly started = signal(false);
  readonly active = this.started.asReadonly();
  readonly available = signal(false);
  readonly arabic = signal(false);
  private path = '';
  private lastPage = '';
  private initialized = false;
  private purchases = new Set<string>();

  initialize(): void {
    if (this.initialized || !this.browser || !/^G-[A-Z0-9]{4,20}$/.test(this.id)) return;
    const w = this.win;
    if (!w || w.location.protocol !== 'https:' || w.location.hostname !== 'korafc.com') return;
    this.initialized = true;
    this.available.set(true);
    this.updatePath(this.router?.url ?? w.location.pathname);
    const sub = this.router?.events.subscribe(event => {
      if (event instanceof NavigationEnd) this.updatePath(event.urlAfterRedirects);
    });
    this.destroy.onDestroy(() => sub?.unsubscribe());
    const storage = (event: StorageEvent) => {
      if (event.key === CONSENT_KEY || event.key === null) {
        const choice = this.readChoice();
        if (choice !== this.choice()) {
          if (choice === 'granted') { this.choiceState.set(choice); this.start(); }
          else { this.choiceState.set(choice); this.stop(); }
        }
      }
    };
    w.addEventListener('storage', storage);
    this.destroy.onDestroy(() => w.removeEventListener('storage', storage));
    const choice = this.readChoice();
    this.choiceState.set(choice);
    if (choice === 'granted') this.start();
  }
  private get win(): GaWindow | null { return this.browser ? this.doc.defaultView as GaWindow : null; }
  private readChoice(): Choice | null {
    try {
      const value = this.win?.localStorage.getItem(CONSENT_KEY);
      return value === 'granted' || value === 'denied' ? value : null;
    } catch { return null; }
  }
  choose(choice: Choice): void {
    if (!this.available()) return;
    this.choiceState.set(choice);
    try { this.win?.localStorage.setItem(CONSENT_KEY, choice); } catch { /* in-memory choice */ }
    if (choice === 'granted') this.start(); else this.stop();
  }
  private disabled(value: boolean): void {
    const w = this.win;
    if (w) Reflect.set(w, 'ga-disable-' + this.id, value);
  }
  private start(): void {
    const w = this.win;
    if (!w || this.active() || this.choice() !== 'granted') return;
    this.disabled(false);
    w.dataLayer ??= [];
    if (!w.gtag) {
      // Google expects an arguments object, not an array.
      w.gtag = function (..._args: unknown[]) { w.dataLayer!.push(arguments); };
      w.gtag('consent', 'default', { analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' });
      w.gtag('consent', 'update', { analytics_storage: 'granted' });
      w.gtag('js', new Date());
      w.gtag('config', this.id, {
        send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false,
        page_location: this.location(), page_referrer: this.referrer(), page_title: this.path,
      });
      const script = this.doc.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(this.id);
      this.doc.head.appendChild(script);
    } else {
      w.gtag('consent', 'update', { analytics_storage: 'granted' });
    }
    this.started.set(true);
    this.lastPage = '';
    this.pageView();
  }
  private stop(): void {
    this.disabled(true);
    this.started.set(false);
    this.lastPage = '';
    // Disable the already-loaded tag and erase first-party GA cookies on withdrawal.
    if (!this.win?.gtag) return;
    this.win.gtag('consent', 'update', { analytics_storage: 'denied' });
    for (const cookie of this.doc.cookie.split(';')) {
      const name = cookie.split('=')[0].trim();
      if (!/^_ga(?:_|$)/.test(name)) continue;
      for (const domain of ['', '; Domain=korafc.com', '; Domain=.korafc.com']) {
        this.doc.cookie = name + '=; Max-Age=0; Path=/' + domain;
      }
    }
  }
  private updatePath(url: string): void {
    this.path = safePagePath(url);
    this.arabic.set(this.path === '/ar' || this.path.startsWith('/ar/') ||
      (['/cart', '/checkout', '/order'].includes(this.path) && this.doc.documentElement.lang === 'ar'));
    this.pageView();
  }
  private location(): string { return 'https://korafc.com' + (this.path || '/'); }
  private referrer(): string {
    try { return new URL(this.doc.referrer).origin; } catch { return ''; }
  }
  private pageView(): void {
    if (!this.active() || this.path === this.lastPage) return;
    this.lastPage = this.path;
    // Do not leak query parameters, order-access links, hash fragments or unknown paths.
    this.win?.gtag?.('set', { page_location: this.location(), page_referrer: this.referrer(), page_title: this.path });
    this.send('page_view');
  }
  private send(event: string, params: object = {}): void {
    if (!this.active() || this.choice() !== 'granted') return;
    try {
      this.win?.gtag?.('event', event, { ...params, send_to: this.id, page_location: this.location(), page_referrer: this.referrer(), page_title: this.path });
    } catch { /* Analytics must never interrupt shopping or form submissions. */ }
  }
  ecommerce(event: EcommerceEvent, items: AnalyticsItem[]): void {
    if (!items.length) return;
    this.send(event, { currency: 'EGP', value: ecommerceValue(items), items });
  }
  lead(event: 'generate_lead' | 'newsletter_request'): void { this.send(event); }
  purchase(order: { orderNumber: string; status: string; paymentMethod: string; paymentStatus: string; subtotalMinor: number; shippingMinor: number; lines: { productId: number; name: string; unitPriceMinor: number; quantity: number }[] }): void {
    if (!this.active() || !/^KORA-\d+$/.test(order.orderNumber) || this.purchases.has(order.orderNumber)) return;
    // COD is a placed, confirmed order, not settled revenue. Never count pending/failed prepaid orders.
    if (!['confirmed', 'fulfilled'].includes(order.status) || (order.paymentMethod !== 'cod' && order.paymentStatus !== 'paid')) return;
    this.purchases.add(order.orderNumber);
    this.send('purchase', {
      transaction_id: order.orderNumber, currency: 'EGP', value: order.subtotalMinor / 100,
      shipping: order.shippingMinor / 100, payment_type: order.paymentMethod,
      items: order.lines.map(line => commerceItem(line.productId, line.name, line.unitPriceMinor, line.quantity)),
    });
  }
}
