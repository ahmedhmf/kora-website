import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductDetail } from './storefront.models';
import { errorMessage } from './storefront-errors';

@Component({
  selector: 'app-product-page',
  imports: [RouterLink],
  template: `
    <section class="page">
      <a routerLink="/shop">{{ lang.pick('Back to shop', 'العودة إلى المتجر') }}</a>
      @if (detail(); as item) {
        <h1 dir="auto">{{ item.name }}</h1>
        <p dir="auto">{{ item.description }}</p>
      } @else if (error(); as failure) {
        <h1>{{ lang.pick('Product unavailable', 'المنتج غير متاح') }}</h1>
        <p role="alert">{{ message(failure) }}</p>
        <button type="button" (click)="reload.update((value) => value + 1)">
          {{ lang.pick('Try again', 'حاول مرة أخرى') }}
        </button>
      } @else {
        <h1 role="status">{{ lang.pick('Loading product…', 'جارٍ تحميل المنتج…') }}</h1>
      }
    </section>
  `,
  styleUrl: './pending-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly api = inject(StorefrontApi);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly detail = signal<ProductDetail | null>(null);
  protected readonly error = signal<StoreError | null>(null);
  protected readonly reload = signal(0);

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
        next: (detail) => this.detail.set(detail),
        error: (failure) => this.error.set(storeError(failure)),
      });
      onCleanup(() => sub.unsubscribe());
    });
  }
  protected message(error: StoreError): string {
    return this.lang.pick(...errorMessage(error, true));
  }
}
