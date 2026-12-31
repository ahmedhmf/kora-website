import {MerchandisingPanel} from './merchandising';
import { AnalyticsService, commerceItem } from '../../core/analytics/analytics.service';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductDetail } from './storefront.models';
import { errorMessage } from './storefront-errors';
import { assignedMedia, displayMedia, primaryMedia } from './storefront-variant-media';
import { formatEgp } from './storefront-format';
import { StorefrontMedia } from './storefront-media';
import { StorefrontSeo } from './storefront-seo';
import { ProductFaq } from './product-faq';
import { publicSpecifications } from './public-specifications';
import { CartMutation, orderableQuantity, StorefrontCart } from './storefront-cart';
import { categoryFrom, categoryLabel, featuredFrom, filterParams } from './storefront-filters';
import {
  chooseColor,
  chooseSize,
  colorOptions,
  initialVariant,
  isAvailable,
  sizeOptions,
} from './storefront-variants';

@Component({
  selector: 'app-product-page',
  imports: [MerchandisingPanel, RouterLink, StorefrontMedia, ProductFaq],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly api = inject(StorefrontApi);
  private readonly seo = inject(StorefrontSeo);
  private readonly analytics = inject(AnalyticsService);
  protected readonly cart = inject(StorefrontCart);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  private readonly query = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly backParams = computed(() =>
    filterParams(categoryFrom(this.query()), featuredFrom(this.query())),
  );
  protected readonly detail = signal<ProductDetail | null>(null);
  protected readonly specifications = computed(() => publicSpecifications(this.detail()?.specifications, this.lang.locale()));
  protected readonly error = signal<StoreError | null>(null);
  protected readonly reload = signal(0);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly activeMediaId = signal<string | null>(null);
  protected readonly quantity = signal(1);
  // Remaining purchasable stock for this SKU, minus quantities already in the cart.
  protected readonly stockCapacity = computed(() => {
    const variant = this.selected();
    return variant ? Math.max(0, (orderableQuantity(variant) ?? 0) - (this.cart.lines().find(l => l.productId === variant.productId)?.quantity ?? 0)) : 0;
  });
  protected readonly capacity = computed(() => {
    const id = this.selectedId();
    return id === null ? 0 : Math.min(this.stockCapacity(), this.cart.capacityFor(id));
  });
  protected readonly maxQuantity = computed(() => Math.max(1, this.capacity()));
  protected readonly addResult = signal<CartMutation | null>(null);
  protected readonly addedQuantity = signal(0);
  private loadedSlug?: string;
  private viewed = '';
  protected readonly variants = computed(() => this.detail()?.variants ?? []);
  protected readonly selected = computed(() =>
    this.variants().find((v) => v.productId === this.selectedId()),
  );
  protected readonly sizes = computed(() => sizeOptions(this.variants()));
  protected readonly colors = computed(() =>
    colorOptions(this.variants(), this.selected()?.size ?? null),
  );
  protected readonly media = computed(() => displayMedia(this.detail(),this.selected()));
  protected readonly activeMediaIndex = computed(() =>
    this.media().findIndex((image) => image.id === this.activeMediaId()),
  );
  protected readonly activeMedia = computed(() =>
    this.media().find((m) => m.id === this.activeMediaId()),
  );
  protected readonly available = computed(() => {
    const variant = this.selected();
    return variant !== undefined && isAvailable(variant);
  });

  constructor() {
    effect(() => {
      const detail = this.detail();
      const variant = this.selected();
      const key = detail && variant ? detail.slug + '/' + detail.locale : '';
      if (!this.analytics.active() || !detail || !variant || this.viewed === key) return;
      this.viewed = key;
      this.analytics.ecommerce('view_item', [commerceItem(variant.productId, detail.name, variant.price.amountMinor, 1, detail.category, detail.slug)]);
    });
    effect((onCleanup) => {
      this.reload();
      const slug = this.params().get('slug');
      const variantId = this.params().get('variantId');
      const locale = this.lang.locale();
      this.detail.set(null);
      this.error.set(null);
      this.addResult.set(null);
      if (!slug) {
        this.error.set('unavailable');
        return;
      }
      const sub = this.api.product(slug, locale).subscribe({
        next: (detail) => {
          const sameProduct = this.loadedSlug === detail.slug;
          const previousId = sameProduct ? (this.selectedId() ?? undefined) : undefined;
          const previousMedia = sameProduct ? this.activeMediaId() : null;
          const selected = variantId === null
            ? initialVariant(detail.variants, previousId)
            : detail.variants.find(v => String(v.productId) === variantId);
          if (variantId !== null && !selected) {
            this.error.set('unavailable');
            return;
          }
          this.selectedId.set(selected?.productId ?? null);
          const gallery=displayMedia(detail,selected);
          this.activeMediaId.set(
            (selected?.productId === previousId ? gallery.find(m=>m.id===previousMedia)?.id : undefined)
              ?? primaryMedia(gallery)?.id ?? null,
          );
          if (
            !sameProduct ||
            selected?.productId !== previousId ||
            !selected ||
            !isAvailable(selected)
          )
            this.quantity.set(1);
          this.loadedSlug = detail.slug;
          this.detail.set(detail);
        },
        error: (failure) => this.error.set(storeError(failure)),
      });
      onCleanup(() => sub.unsubscribe());
    });
    effect(() => {
      const item = this.detail();
      const failure = this.error();
      const title = item
        ? item.seoTitle.trim() || item.name + ' | KORA®'
        : this.lang.pick(
            failure ? 'Product unavailable | KORA®' : 'Product | KORA®',
            failure ? 'المنتج غير متاح | كورا' : 'المنتج | كورا',
          );
      if (this.route.snapshot.data['premiumPreview']) {
        this.seo.update(item ? item.name + ' | KORA Preview' : title, item?.shortDescription ?? '', false);
      } else if (item) {
        const variant = this.params().has('variantId') ? this.selected() : undefined;
        this.seo.product(variant ? { ...item, variants: [variant] } : item);
      }
      else this.seo.update(title, '', false);
    });
  }

  protected moveMedia(delta: number): void {
    const next = this.media()[this.activeMediaIndex() + delta];
    if (next) this.activeMediaId.set(next.id);
  }

  protected selectSize(size: string | null): void {
    const next = chooseSize(this.variants(), size, this.selected()?.color ?? null);
    if (next && next.productId !== this.selectedId()) {
      if (assignedMedia(this.detail(),this.selected()).length || assignedMedia(this.detail(),next).length)
        this.activeMediaId.set(primaryMedia(displayMedia(this.detail(),next))?.id ?? null);
      this.selectedId.set(next.productId);
      this.quantity.set(1);
      this.addResult.set(null);
    }
  }
  protected selectColor(color: string | null): void {
    const next = chooseColor(this.variants(), this.selected()?.size ?? null, color);
    if (next && next.productId !== this.selectedId()) {
      if (assignedMedia(this.detail(),this.selected()).length || assignedMedia(this.detail(),next).length)
        this.activeMediaId.set(primaryMedia(displayMedia(this.detail(),next))?.id ?? null);
      this.selectedId.set(next.productId);
      this.quantity.set(1);
      this.addResult.set(null);
    }
  }
  protected changeQuantity(delta: number): void {
    if (this.available()) {
      this.quantity.update((n) => Math.max(1, Math.min(this.maxQuantity(), n + delta)));
      this.addResult.set(null);
    }
  }

  protected addToCart(): void {
    const detail = this.detail();
    const id = this.selectedId();
    if (!detail || id === null || !this.available()) return;
    const quantity = this.quantity();
    const result = this.cart.add(detail, id, quantity);
    this.addResult.set(result);
    if (result === 'ok') {
      const variant = this.selected();
      if (variant) this.analytics.ecommerce('add_to_cart', [commerceItem(id, detail.name, variant.price.amountMinor, quantity, detail.category, detail.slug)]);
      this.addedQuantity.set(quantity);
      this.quantity.set(1);
    }
  }

  protected cartError(result: CartMutation): string {
    switch (result) {
      case 'item-limit':
        return this.lang.pick(
          'Your cart can contain up to 20 items.',
          'يمكن أن تحتوي السلة على 20 قطعة كحد أقصى.',
        );
      case 'variant-limit':
        return this.lang.pick(
          'Your cart can contain up to 10 different variants.',
          'يمكن أن تحتوي السلة على 10 خيارات مختلفة كحد أقصى.',
        );
      case 'stock-limit':
        return this.lang.pick('Stock limit reached for this variant.', 'تم بلوغ الكمية المتاحة لهذا الخيار.');
      case 'unavailable':
        return this.lang.pick('This variant is no longer available.', 'هذا الخيار لم يعد متاحاً.');
      default:
        return this.lang.pick(
          'Could not add this item. Please try again.',
          'تعذر إضافة المنتج. حاول مرة أخرى.',
        );
    }
  }

  protected money(amount: number): string {
    return formatEgp(amount, this.lang.locale());
  }
  protected number(value: number): string {
    return new Intl.NumberFormat(this.lang.locale() === 'ar' ? 'ar-EG' : 'en-EG').format(value);
  }
  protected categoryName(item: ProductDetail): string {
    return this.lang.pick(...categoryLabel(item.category));
  }
  protected unavailableColors(size: string | null): string {
    return colorOptions(this.variants(), size)
      .map((option) => option.value)
      .filter((value): value is string => value !== null)
      .join(' · ');
  }
  protected option(value: string | null): string {
    return value ?? this.lang.pick('Not specified', 'غير محدد');
  }
  protected message(error: StoreError): string {
    return this.lang.pick(...errorMessage(error, true));
  }
}
