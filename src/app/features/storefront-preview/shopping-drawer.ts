import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, from, map, mergeMap, of } from 'rxjs';
import { AnalyticsService, commerceItem } from '../../core/analytics/analytics.service';
import { StorefrontApi, StoreError, storeError } from '../storefront/storefront-api';
import { CartMutation, StorefrontCart, orderableQuantity, CART_MAX_ITEMS } from '../storefront/storefront-cart';
import { CartLineView, CatalogResult, resolveCartLine } from '../storefront/storefront-cart-validation';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ProductDetail, ProductSummary, ProductVariant, StoreLocale } from '../storefront/storefront.models';
import { displayMedia, primaryMedia } from '../storefront/storefront-variant-media';
import { formatEgp } from '../storefront/storefront-format';
import { errorMessage } from '../storefront/storefront-errors';

@Component({
  selector: 'app-shopping-drawer',
  imports: [RouterLink, StorefrontMedia],
  templateUrl: './shopping-drawer.html',
  styleUrl: './shopping-drawer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShoppingDrawer {
  readonly locale = input.required<StoreLocale>();
  readonly quickItem = input<ProductSummary | null>(null);
  readonly added = input(false);
  readonly preferredVariantId = input<number | null>(null);
  readonly preferredPriceMinor = input<number | null>(null);
  readonly dismissed = output<void>();
  private readonly api = inject(StorefrontApi);
  private readonly analytics = inject(AnalyticsService);
  protected readonly cart = inject(StorefrontCart);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');
  protected readonly mode = signal<'quick'|'cart'>('cart');
  protected readonly detail = signal<ProductDetail | null>(null);
  protected readonly loading = signal(false);
  protected readonly failure = signal<StoreError | null>(null);
  protected readonly chosen = signal<number | null>(null);
  protected readonly quantity = signal(1);
  protected readonly message = signal('');
  protected readonly success = signal(false);
  private readonly reload = signal(0);
  private readonly results = signal(new Map<string, CatalogResult>());
  protected readonly selected = computed(() => this.detail()?.variants.find(v => v.productId === this.chosen()));
  protected readonly quickImage = computed(() => primaryMedia(displayMedia(this.detail(),this.selected())) ?? this.quickItem()?.image);
  protected readonly capacity = computed(() => {
    const variant = this.selected();
    return variant ? this.cart.capacityFor(variant.productId, orderableQuantity(variant) ?? 0) : 0;
  });
  protected readonly views = computed(() => this.cart.lines().map(line => resolveCartLine(line, this.results().get(line.slug))));
  protected readonly changed = computed(() => this.views().some(v => v.priceChanged));
  protected readonly attention = computed(() => this.views().some(v => !['ready','checking'].includes(v.status)));
  protected readonly subtotal = computed(() => this.views().every(v => v.status === 'ready' && v.current)
    ? this.views().reduce((sum,v) => sum + v.current!.unitPriceMinor * v.line.quantity, 0) : null);

  constructor() {
    afterNextRender(() => this.dialog()?.nativeElement.showModal());
    inject(DestroyRef).onDestroy(() => {
      const dialog = this.dialog()?.nativeElement;
      if (dialog?.open) dialog.close();
    });
    effect(() => {
      this.mode.set(this.quickItem() ? 'quick' : 'cart');
      this.success.set(this.added());
    });
    effect(cleanup => {
      const item = this.quickItem(), locale = this.locale(), preferred = this.preferredVariantId(), expectedPrice = this.preferredPriceMinor();
      this.reload();
      if (this.mode() !== 'quick' || !item) return;
      this.loading.set(true); this.failure.set(null); this.detail.set(null);
      this.chosen.set(null); this.quantity.set(1); this.message.set('');
      const sub = this.api.product(item.slug, locale).subscribe({
        next: detail => {
          if (detail.slug !== item.slug || !Array.isArray(detail.variants)) {
            this.failure.set('unexpected');
          } else {
            this.detail.set(detail);
            // A specific advisor result is an explicit choice, but must be
            // revalidated. Never substitute a different variant automatically.
            if (preferred !== null) {
              const exact = detail.variants.find(v => v.productId === preferred && (orderableQuantity(v) ?? 0) > 0);
              if (exact) {
                this.chosen.set(exact.productId);
                if (expectedPrice !== null && exact.price.amountMinor !== expectedPrice)
                  this.message.set(this.t('The recommended option’s price has changed. Review the current price before adding.', 'تغيّر سعر الخيار المقترح. راجع السعر الحالي قبل الإضافة.'));
              }
              else this.message.set(this.t('The recommended option is no longer available. Choose another option.', 'الخيار المقترح لم يعد متاحًا. اختر خيارًا آخر.'));
            } else if (detail.variants.length === 1 && (orderableQuantity(detail.variants[0]) ?? 0) > 0) this.chosen.set(detail.variants[0].productId);
          }
          this.loading.set(false);
        },
        error: failure => { this.failure.set(storeError(failure)); this.loading.set(false); },
      });
      cleanup(() => sub.unsubscribe());
    });
    effect(cleanup => {
      const locale = this.locale(); this.reload();
      if (this.mode() !== 'cart') return;
      this.cart.identityKey();
      const slugs = untracked(() => [...new Set(this.cart.lines().map(line => line.slug))]);
      this.results.set(new Map());
      const sub = from(slugs).pipe(mergeMap(slug => this.api.product(slug, locale).pipe(
        map(detail => [slug,{detail}] as const),
        catchError(failure => of([slug,{error:storeError(failure)}] as const)),
      ),3)).subscribe(([slug,result]) => {
        this.results.update(previous => new Map(previous).set(slug,result));
        untracked(() => this.cart.refreshSnapshots(this.cart.lines().filter(line => line.slug === slug).flatMap(line => {
          const view = resolveCartLine(line,result);
          return view.current ? [{slug,productId:line.productId,snapshot:view.current}] : [];
        })));
      });
      cleanup(() => sub.unsubscribe());
    });
  }

  protected t(en: string, ar: string): string { return this.locale() === 'ar' ? ar : en; }
  protected money(minor: number): string { return formatEgp(minor,this.locale()); }
  protected number(value: number): string { return new Intl.NumberFormat(this.t('en-EG','ar-EG')).format(value); }
  protected productPath(slug: string): string { return this.t('/shop-preview/','/ar/shop-preview/') + slug; }
  protected close(): void {
    const dialog = this.dialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.dismissed.emit();
  }
  protected cancel(event: Event): void { event.preventDefault(); this.close(); }
  protected backdrop(event: MouseEvent): void { if (event.target === this.dialog()?.nativeElement) this.close(); }
  protected retry(): void { this.reload.update(n=>n+1); this.message.set(''); }
  protected failureText(failure: StoreError): string { return this.t(...errorMessage(failure,true)); }
  protected option(variant: ProductVariant): string {
    return [variant.size,variant.color,this.money(variant.price.amountMinor), (orderableQuantity(variant) ?? 0) === 0 ? this.t('Unavailable','غير متاح') : ''].filter(Boolean).join(' · ');
  }
  protected optionDisabled(variant: ProductVariant): boolean { return (orderableQuantity(variant) ?? 0) === 0; }
  protected choose(value: string): void {
    const next = this.detail()?.variants.find(v => String(v.productId) === value && !this.optionDisabled(v));
    this.chosen.set(next?.productId ?? null); this.quantity.set(1); this.message.set('');
  }
  protected changeQuick(delta: number): void {
    this.quantity.update(n=>Math.max(1,Math.min(this.capacity(),n+delta))); this.message.set('');
  }
  protected add(): void {
    const detail = this.detail(), variant = this.selected(), quantity = this.quantity();
    if (!detail || !variant || quantity > this.capacity()) return;
    const result = this.cart.add(detail,variant.productId,quantity);
    if (result !== 'ok') { this.message.set(this.mutationError(result)); return; }
    this.analytics.ecommerce('add_to_cart',[commerceItem(variant.productId,detail.name,variant.price.amountMinor,quantity,detail.category,detail.slug)]);
    this.message.set(''); this.success.set(true);
    this.closeButton()?.nativeElement.focus();
    this.mode.set('cart');
  }
  protected name(view: CartLineView): string {
    return view.current?.name || (view.line.snapshot?.locale === this.locale() ? view.line.snapshot.name : '') || view.line.slug;
  }
  protected image(view: CartLineView): string | null { return view.status === 'unavailable' ? null : view.current?.imagePath ?? view.line.snapshot?.imagePath ?? null; }
  protected variant(view: CartLineView): string {
    const data = view.current ?? view.line.snapshot;
    return [data?.size,data?.color].filter(Boolean).join(' · ');
  }
  protected status(view: CartLineView): string {
    switch (view.status) {
      case 'checking': return this.t('Checking price & stock…','جارٍ التحقق من السعر والمخزون…');
      case 'ready': return this.t('In stock','متوفر');
      case 'out_of_stock': return this.t('Out of stock','غير متوفر');
      case 'stock_limit': return this.t('Available quantity: ','الكمية المتاحة: ') + this.number(view.current?.maxOrderQuantity ?? 0);
      case 'unavailable': return this.t('Variant unavailable','الخيار غير متاح');
      default: return this.t('Could not verify item','تعذر التحقق من المنتج');
    }
  }
  protected canIncrease(view: CartLineView): boolean {
    return view.status === 'ready' && this.cart.count() < CART_MAX_ITEMS && view.line.quantity < (view.current?.maxOrderQuantity ?? 0);
  }
  protected change(view: CartLineView, delta: number): void {
    if ((delta > 0 && !this.canIncrease(view)) || (delta < 0 && view.line.quantity <= 1)) return;
    const result = this.cart.setQuantity(view.line.productId,view.line.quantity+delta);
    this.message.set(result === 'ok' ? '' : this.mutationError(result));
    if (result === 'ok') this.measure(view,delta>0?'add_to_cart':'remove_from_cart',Math.abs(delta));
  }
  protected remove(view: CartLineView): void {
    this.cart.remove(view.line.productId); this.message.set(''); this.success.set(false);
    this.measure(view,'remove_from_cart',view.line.quantity);
    this.closeButton()?.nativeElement.focus();
  }
  private measure(view: CartLineView,event:'add_to_cart'|'remove_from_cart',quantity:number): void {
    const snapshot = view.current ?? view.line.snapshot;
    if (snapshot) this.analytics.ecommerce(event,[commerceItem(view.line.productId,snapshot.name || view.line.slug,snapshot.unitPriceMinor,quantity,undefined,view.line.slug)]);
  }
  private mutationError(result: CartMutation): string {
    switch(result) {
      case 'stock-limit': return this.t('Stock limit reached.','تم بلوغ حد المخزون.');
      case 'item-limit': return this.t('Cart limit: 20 items.','حد السلة: ٢٠ قطعة.');
      case 'variant-limit': return this.t('Cart limit: 10 different variants.','حد السلة: ١٠ خيارات مختلفة.');
      case 'unavailable': return this.t('This variant is unavailable.','هذا الخيار غير متاح.');
      default: return this.t('Could not update your cart. Try again.','تعذر تحديث السلة. حاول مرة أخرى.');
    }
  }
}
