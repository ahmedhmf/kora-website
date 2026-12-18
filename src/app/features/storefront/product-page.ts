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
import { formatEgp } from './storefront-format';
import { StorefrontMedia } from './storefront-media';
import { StorefrontSeo } from './storefront-seo';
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
  imports: [RouterLink, StorefrontMedia],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly api = inject(StorefrontApi);
  private readonly seo = inject(StorefrontSeo);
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
  protected readonly error = signal<StoreError | null>(null);
  protected readonly reload = signal(0);
  protected readonly selectedId = signal<number | null>(null);
  protected readonly activeMediaId = signal<string | null>(null);
  protected readonly quantity = signal(1);
  // Public checkout contract limits order quantity, NOT a known stock amount.
  protected readonly maxQuantity = 20;
  private loadedSlug?: string;
  protected readonly variants = computed(() => this.detail()?.variants ?? []);
  protected readonly selected = computed(() =>
    this.variants().find((v) => v.productId === this.selectedId()),
  );
  protected readonly sizes = computed(() => sizeOptions(this.variants()));
  protected readonly colors = computed(() =>
    colorOptions(this.variants(), this.selected()?.size ?? null),
  );
  protected readonly media = computed(() => this.detail()?.media ?? []);
  protected readonly activeMedia = computed(() =>
    this.media().find((m) => m.id === this.activeMediaId()),
  );
  protected readonly available = computed(() => {
    const variant = this.selected();
    return variant !== undefined && isAvailable(variant);
  });

  constructor() {
    effect((onCleanup) => {
      this.reload();
      const slug = this.params().get('slug');
      const locale = this.lang.locale();
      this.detail.set(null);
      this.error.set(null);
      if (!slug) {
        this.error.set('unavailable');
        return;
      }
      const sub = this.api.product(slug, locale).subscribe({
        next: (detail) => {
          const sameProduct = this.loadedSlug === detail.slug;
          const previousId = sameProduct ? (this.selectedId() ?? undefined) : undefined;
          const previousMedia = sameProduct ? this.activeMediaId() : null;
          const selected = initialVariant(detail.variants, previousId);
          this.selectedId.set(selected?.productId ?? null);
          this.activeMediaId.set(
            detail.media.find((m) => m.id === previousMedia)?.id ??
              detail.media.find((m) => m.primary)?.id ??
              detail.media[0]?.id ??
              null,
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
      this.seo.update(
        title,
        item ? item.seoDescription.trim() || item.shortDescription || item.name : '',
        !!item,
      );
    });
  }

  protected selectSize(size: string | null): void {
    const next = chooseSize(this.variants(), size, this.selected()?.color ?? null);
    if (next && next.productId !== this.selectedId()) {
      this.selectedId.set(next.productId);
      this.quantity.set(1);
    }
  }
  protected selectColor(color: string | null): void {
    const next = chooseColor(this.variants(), this.selected()?.size ?? null, color);
    if (next && next.productId !== this.selectedId()) {
      this.selectedId.set(next.productId);
      this.quantity.set(1);
    }
  }
  protected changeQuantity(delta: number): void {
    if (this.available())
      this.quantity.update((n) => Math.max(1, Math.min(this.maxQuantity, n + delta)));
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
