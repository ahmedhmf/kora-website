import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductSummary } from './storefront.models';
import { formatRange, mergeCatalog } from './storefront-format';
import { errorMessage } from './storefront-errors';

@Component({
  selector: 'app-shop-page',
  imports: [RouterLink],
  templateUrl: './shop-page.html',
  styleUrl: './shop-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopPage {
  protected readonly lang = inject(StorefrontLanguage);
  private readonly api = inject(StorefrontApi);
  protected readonly items = signal<ProductSummary[]>([]);
  protected readonly cursor = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<StoreError | null>(null);
  private request?: Subscription;
  private readonly seenCursors = new Set<string>();

  constructor() {
    effect(() => {
      const locale = this.lang.locale();
      this.request?.unsubscribe();
      this.items.set([]);
      this.cursor.set(null);
      this.seenCursors.clear();
      this.fetchPage(locale);
    });
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  protected retry(): void {
    if (!this.loading()) this.fetchPage(this.lang.locale(), this.cursor() ?? undefined);
  }

  protected loadMore(): void {
    const cursor = this.cursor();
    if (!this.loading() && cursor !== null) this.fetchPage(this.lang.locale(), cursor);
  }

  protected price(item: ProductSummary): string {
    return formatRange(item.price, this.lang.locale());
  }
  protected image(item: ProductSummary): string | null {
    try {
      return this.api.image(item.image.path);
    } catch {
      return null;
    }
  }
  protected message(error: StoreError): string {
    return this.lang.pick(...errorMessage(error));
  }

  private fetchPage(locale: 'en' | 'ar', cursor?: string): void {
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api.catalog({ locale, limit: 12, cursor }).subscribe({
      next: (page) => {
        this.items.update((items) => mergeCatalog(items, page.items));
        // Prevent a broken server cursor from offering an infinite loop.
        if (
          page.nextCursor !== null &&
          (page.nextCursor === cursor || this.seenCursors.has(page.nextCursor))
        ) {
          this.cursor.set(null);
          this.error.set('unexpected');
        } else {
          if (cursor !== undefined) this.seenCursors.add(cursor);
          this.cursor.set(page.nextCursor);
        }
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.error.set(storeError(error));
      },
    });
  }
}
