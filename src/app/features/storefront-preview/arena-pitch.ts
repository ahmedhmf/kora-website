import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ProductSummary, StoreLocale } from '../storefront/storefront.models';
import { formatRange } from '../storefront/storefront-format';

@Component({
  selector: 'app-arena-pitch',
  imports: [RouterLink, StorefrontMedia],
  templateUrl: './arena-pitch.html',
  styleUrl: './arena-pitch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArenaPitch {
  readonly locale = input.required<StoreLocale>();
  readonly arena = input.required<ProductSummary[]>();
  readonly selectedSlug = input<string>();
  readonly loading = input(false);
  readonly hasItems = input(false);
  readonly error = input(false);
  readonly spotlight = output<ProductSummary>();
  protected t(en: string, ar: string): string { return this.locale() === 'ar' ? ar : en; }
  protected price(item: ProductSummary): string { return formatRange(item.price,this.locale()); }
  protected productPath(item: ProductSummary): string { return this.t('/shop-preview/', '/ar/shop-preview/') + item.slug; }
  protected availability(item: ProductSummary): string {
    return item.availability === 'in_stock' ? this.t('In stock', 'متوفر') : this.t('Out of stock', 'غير متوفر');
  }
}
