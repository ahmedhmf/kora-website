import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductDetail } from './storefront.models';
import { StorefrontMedia } from './storefront-media';
import { publicSpecifications } from './public-specifications';
import { formatEgp } from './storefront-format';
import { categoryLabel } from './storefront-filters';
import { AnalyticsService, catalogItem } from '../../core/analytics/analytics.service';
import { errorMessage } from './storefront-errors';

type Column = { slug: string; product: ProductDetail; error?: never } |
  { slug: string; product?: never; error: StoreError };

@Component({
  selector: 'app-product-comparison',
  imports: [RouterLink, StorefrontMedia],
  templateUrl: './product-comparison.html',
  styleUrl: './product-comparison.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductComparison {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly api = inject(StorefrontApi);
  private readonly analytics = inject(AnalyticsService);
  readonly slugs = input.required<readonly string[]>();
  readonly removeProduct = output<string>();
  protected readonly columns = signal<Column[]>([]);
  protected readonly loading = signal(true);
  private readonly revision = signal(0);

  protected readonly rows = computed(() => {
    const locale = this.lang.locale();
    const columns = this.columns();
    const products = columns.map(column => publicSpecifications(column.product?.specifications, locale));
    const labels = new Map<string, string>();
    for (const specs of products) for (const spec of specs) labels.set(spec.key, spec.label);
    return [...labels].map(([key, label]) => ({
      key, label, values: products.map(specs => specs.find(spec => spec.key === key)?.value),
    }));
  });

  constructor() {
    effect(onCleanup => {
      this.revision();
      const locale = this.lang.locale();
      const slugs = [...new Set(this.slugs())].slice(0, 4);
      this.columns.set([]);
      this.loading.set(slugs.length >= 2);
      if (slugs.length < 2) return;
      const request = forkJoin(slugs.map(slug =>
        this.api.product(slug, locale).pipe(
          map((product): Column => product.slug === slug && product.locale === locale
            ? { slug, product } : { slug, error: 'unexpected' }),
          catchError((error: unknown) => of<Column>({ slug, error: storeError(error) })),
        )
      )).subscribe(columns => {
        this.columns.set(columns);
        this.loading.set(false);
      });
      onCleanup(() => request.unsubscribe());
    });
  }

  protected selectProduct(product: ProductDetail): void {
    this.analytics.ecommerce('select_item',[catalogItem(product.slug,product.category)],{item_list_id:'comparison',item_list_name:'comparison'});
  }
  protected retry(): void { this.revision.update(value => value + 1); }
  protected label(product: ProductDetail): string { return this.lang.pick(...categoryLabel(product.category)); }
  protected unavailable(): string { return this.lang.pick('Not provided', 'غير محدد'); }
  protected errorText(error: StoreError): string { return this.lang.pick(...errorMessage(error, true)); }
  protected price(product: ProductDetail): string {
    const amounts = product.variants
      .filter(v => v.price.currency === 'EGP' && Number.isSafeInteger(v.price.amountMinor) && v.price.amountMinor > 0)
      .map(v => v.price.amountMinor);
    if (!amounts.length) return this.unavailable();
    const min = Math.min(...amounts), max = Math.max(...amounts);
    const format = (amount: number) => formatEgp(amount, this.lang.locale());
    return min === max ? format(min) : format(min) + ' – ' + format(max);
  }
  protected availability(product: ProductDetail): string {
    if (!product.variants.length) return this.unavailable();
    return product.variants.some(v => v.availability === 'in_stock')
      ? this.lang.pick('In stock', 'متوفر') : this.lang.pick('Out of stock', 'غير متوفر');
  }
  protected options(product: ProductDetail, key: 'size' | 'color'): string {
    const options = [...new Set(product.variants.map(v => v[key]).filter((v): v is string => !!v?.trim()))];
    return options.join(' · ') || this.unavailable();
  }
  protected image(product: ProductDetail) {
    return product.media.find(media => media.primary) ?? product.media[0];
  }
}
