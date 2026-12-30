import {MerchandisingPanel} from './merchandising';
import { AnalyticsService, commerceItem } from '../../core/analytics/analytics.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { catchError, from, map, mergeMap, of, timeout } from 'rxjs';
import { StorefrontApi, storeError } from './storefront-api';
import {
  CART_MAX_AMOUNT_MINOR,
  CART_MAX_ITEMS,
  CART_MAX_LINES,
  StorefrontCart,
} from './storefront-cart';
import { CatalogResult, CartLineView, resolveCartLine } from './storefront-cart-validation';
import { formatEgp } from './storefront-format';
import { StorefrontLanguage } from './storefront-language';
import { StorefrontMedia } from './storefront-media';
import { CheckoutSession } from './checkout-session';
import { CartReminderPanel } from './cart-reminder';
import { StorefrontSeo } from './storefront-seo';
import { TransactionProgress } from './transaction-progress';

@Component({
  selector: 'app-cart-page',
  imports: [MerchandisingPanel, RouterLink, StorefrontMedia, CartReminderPanel, TransactionProgress],
  templateUrl: './cart-page.html',
  styleUrls: ['./cart-page.scss','./premium-cart.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartPage {
  protected readonly lang = inject(StorefrontLanguage);
  protected readonly premium = inject(ActivatedRoute).snapshot.data['premiumTransaction'] === true;
  protected shopPath(): string { return this.premium ? this.lang.pick('/shop-preview','/ar/shop-preview') : this.lang.shopPath(); }
  protected productPath(slug:string): string { return this.premium ? this.shopPath()+'/'+slug : this.lang.productPath(slug); }
  protected checkoutPath(): string { return this.premium ? '/checkout-preview' : '/checkout'; }
  protected readonly cart = inject(StorefrontCart);
  protected readonly cartSlugs = computed(()=>this.cart.lines().map(l=>l.slug));
  private readonly api = inject(StorefrontApi);
  private readonly seo = inject(StorefrontSeo);
  private readonly analytics = inject(AnalyticsService);
  private cartMeasured = false;
  private readonly results = signal(new Map<string, CatalogResult>());
  private readonly reload = signal(0);
  protected readonly maxItems = CART_MAX_ITEMS;
  protected readonly maxLines = CART_MAX_LINES;
  protected readonly views = computed(() =>
    this.cart.lines().map((line) => resolveCartLine(line, this.results().get(line.slug))),
  );
  protected readonly checking = computed(() => this.views().some((v) => v.status === 'checking'));
  protected readonly changed = computed(() => this.views().some((v) => v.priceChanged));
  protected readonly needsAttention = computed(() =>
    this.views().some((v) => v.status !== 'ready'),
  );
  protected readonly availableSubtotal = computed(() =>
    this.views().reduce(
      (sum, view) =>
        sum +
        (view.status === 'ready' && view.current
          ? view.current.unitPriceMinor * view.line.quantity
          : 0),
      0,
    ),
  );
  protected readonly hasAvailable = computed(() => this.views().some((v) => v.status === 'ready'));
  protected readonly exceedsAmount = computed(
    () => this.availableSubtotal() > CART_MAX_AMOUNT_MINOR,
  );

  protected readonly checkout = inject(CheckoutSession);
  protected readonly checkoutReady = signal(false);
  protected readonly cartRecoveryAvailable = signal(false);
  protected readonly eligible = computed(
    () =>
      this.cart.count() > 0 && !this.needsAttention() && !this.changed() && !this.exceedsAmount(),
  );
  constructor() {
    effect(() => {
      const views = this.views();
      if (!this.analytics.active() || this.cartMeasured || !views.length || views.some(view => view.status !== 'ready' || !view.current)) return;
      this.cartMeasured = true;
      this.analytics.ecommerce('view_cart', views.map(view => commerceItem(view.line.productId, view.current!.name || view.line.slug, view.current!.unitPriceMinor, view.line.quantity, undefined, view.line.slug)));
    });
    effect((onCleanup) => {
      this.reload();
      this.cartRecoveryAvailable.set(false);
      if (!this.eligible() || this.checkout.uncertain()) {
        this.checkoutReady.set(false);
        return;
      }
      this.checkoutReady.set(false);
      const sub = this.api
        .governorates()
        .pipe(timeout(12000))
        .subscribe({
          next: (v) => {
            this.cartRecoveryAvailable.set(v.cartRecoveryAvailable === true);
            this.checkoutReady.set(
              v.country === 'EG' && Array.isArray(v.governorates) && v.governorates.length > 0,
            );
          },
          error: () => this.checkoutReady.set(false),
        });
      onCleanup(() => sub.unsubscribe());
    });
    effect((onCleanup) => {
      this.reload();
      this.cart.identityKey();
      const locale = this.lang.locale();
      const slugs = untracked(() => [...new Set(this.cart.lines().map((line) => line.slug))]);
      this.results.set(new Map());
      if (!slugs.length) return;
      // GET only. Group by listing and limit concurrent requests; no quantity/stock promises.
      const sub = from(slugs)
        .pipe(
          mergeMap(
            (slug) =>
              this.api.product(slug, locale).pipe(
                timeout({ first: 12_000 }),
                map((detail) => [slug, { detail }] as const),
                catchError((failure) => of([slug, { error: storeError(failure) }] as const)),
              ),
            3,
          ),
        )
        .subscribe(([slug, result]) => {
          // Present each response as it arrives; a slow listing must not block other rows.
          this.results.update((previous) => new Map(previous).set(slug, result));
          untracked(() => {
            const updates = this.cart
              .lines()
              .filter((line) => line.slug === slug)
              .flatMap((line) => {
                const view = resolveCartLine(line, result);
                return view.current
                  ? [{ slug: line.slug, productId: line.productId, snapshot: view.current }]
                  : [];
              });
            this.cart.refreshSnapshots(updates);
          });
        });
      onCleanup(() => sub.unsubscribe());
    });
    effect(() =>
      this.seo.update(this.lang.pick('Shopping cart | KORA®', 'سلة التسوق | كورا'), '', false),
    );
  }

  protected refresh(): void {
    this.reload.update((n) => n + 1);
  }
  protected name(view: CartLineView): string {
    return (
      view.current?.name ||
      (view.line.snapshot?.locale === this.lang.locale() ? view.line.snapshot.name : '') ||
      view.line.slug
    );
  }
  protected size(view: CartLineView): string | null {
    return view.current ? view.current.size : (view.line.snapshot?.size ?? null);
  }
  protected color(view: CartLineView): string | null {
    return view.current ? view.current.color : (view.line.snapshot?.color ?? null);
  }
  protected image(view: CartLineView): string | null {
    if (view.status === 'unavailable') return null;
    return view.current ? view.current.imagePath : (view.line.snapshot?.imagePath ?? null);
  }
  protected status(view: CartLineView): string {
    switch (view.status) {
      case 'checking':
        return this.lang.pick('Checking price and availability…', 'جارٍ التحقق من السعر والتوفر…');
      case 'ready':
        return this.lang.pick('In stock', 'متوفر');
      case 'out_of_stock':
        return this.lang.pick('Out of stock', 'غير متوفر');
      case 'stock_limit':
        return this.lang.pick('Available quantity: ', 'الكمية المتاحة: ') + this.number(view.current?.maxOrderQuantity ?? 0) + this.lang.pick('. Reduce your quantity.', '. قلّل الكمية.');
      case 'unavailable':
        return this.lang.pick('This variant is no longer available.', 'هذا الخيار لم يعد متاحاً.');
      case 'unverified':
        return this.lang.pick(
          'Could not verify this item. Try refreshing.',
          'تعذر التحقق من هذا المنتج. حاول التحديث.',
        );
    }
  }
  protected money(minor: number): string {
    return formatEgp(minor, this.lang.locale());
  }
  protected number(value: number): string {
    return new Intl.NumberFormat(this.lang.locale() === 'ar' ? 'ar-EG' : 'en-EG').format(value);
  }
  protected canIncrease(view: CartLineView): boolean {
    return view.status === 'ready' && this.cart.count() < CART_MAX_ITEMS && view.line.quantity < (view.current?.maxOrderQuantity ?? 0);
  }
  protected change(view: CartLineView, delta: number): void {
    if (delta > 0 && !this.canIncrease(view)) return;
    if (delta < 0 && view.line.quantity <= 1) return;
    if (this.cart.setQuantity(view.line.productId, view.line.quantity + delta) === 'ok') {
      this.measureChange(view, delta > 0 ? 'add_to_cart' : 'remove_from_cart', Math.abs(delta));
    }
  }
  protected remove(view: CartLineView): void {
    this.cart.remove(view.line.productId);
    this.measureChange(view,'remove_from_cart',view.line.quantity);
  }
  private measureChange(view: CartLineView, event: 'add_to_cart' | 'remove_from_cart', quantity: number): void {
    const snapshot = view.current ?? view.line.snapshot;
    if (snapshot) this.analytics.ecommerce(event,[commerceItem(view.line.productId, view.line.slug, snapshot.unitPriceMinor, quantity, undefined, view.line.slug)]);
  }
  protected acceptPrices(): void {
    this.cart.refreshSnapshots(
      this.views().flatMap((view) =>
        view.priceChanged && view.current
          ? [{ slug: view.line.slug, productId: view.line.productId, snapshot: view.current }]
          : [],
      ),
      true,
    );
  }
}
