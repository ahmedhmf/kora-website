import {MerchandisingPanel} from './merchandising';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StorefrontApi, StoreError, storeError } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { Category, ProductSummary, StoreLocale } from './storefront.models';
import { formatRange, mergeCatalog } from './storefront-format';
import { errorMessage } from './storefront-errors';
import {
  categories,
  categoryFrom,
  categoryLabel,
  featuredFrom,
  filterParams,
} from './storefront-filters';
import { StorefrontMedia } from './storefront-media';
import { StorefrontSeo } from './storefront-seo';
import { AnalyticsService, catalogItem } from '../../core/analytics/analytics.service';
import { ReferralCode } from './referral-code';
import { ProductComparison } from './product-comparison';
import { PREMIUM_PILOT_ENABLED } from './premium-pilot';

@Component({
  selector: 'app-shop-page',
  imports: [MerchandisingPanel, RouterLink, StorefrontMedia, ProductComparison],
  templateUrl: './shop-page.html',
  styleUrl: './shop-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopPage {
  protected readonly lang = inject(StorefrontLanguage);
  protected readonly premiumPilot = PREMIUM_PILOT_ENABLED;
  private readonly api = inject(StorefrontApi);
  private readonly seo = inject(StorefrontSeo);
  private readonly analytics = inject(AnalyticsService);
  private measuredList = '';
  private readonly measuredModels = new Set<string>();
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.queryParamMap, {
    initialValue: this.route.snapshot.queryParamMap,
  });
  protected readonly category = computed(() => categoryFrom(this.params()));
  protected readonly featured = computed(() => featuredFrom(this.params()));
  protected readonly categories = [undefined, ...categories];
  protected readonly filterParams = filterParams;
  protected readonly items = signal<ProductSummary[]>([]);
  protected readonly cursor = signal<string | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<StoreError | null>(null);
  protected readonly compared = signal<string[]>([]);
  protected readonly comparisonOpen = signal(false);
  protected readonly compareLimit = 4;
  private request?: Subscription;
  private readonly seenCursors = new Set<string>();

  constructor() {
    const referral=inject(ReferralCode);
    effect(()=>referral.capture(this.params()?.get('ref')??null));
    effect(() => {
      const locale = this.lang.locale();
      const category = this.category();
      const featured = this.featured();
      this.request?.unsubscribe();
      this.items.set([]);
      this.cursor.set(null);
      this.seenCursors.clear();
      this.fetchPage(locale, category, featured);
    });
    effect(() => {
      const key = this.lang.locale() + ':' + this.listId();
      if (key !== this.measuredList) {
        this.measuredList = key;
        this.measuredModels.clear();
      }
      const items = this.items();
      if (!this.analytics.active() || this.loading()) return;
      const fresh = items.flatMap((item,index) => this.measuredModels.has(item.slug) ? [] : [catalogItem(item.slug,item.category,index)]);
      if (!fresh.length) return;
      fresh.forEach(item => this.measuredModels.add(item.item_id));
      this.analytics.ecommerce('view_item_list',fresh,{item_list_id:this.listId(),item_list_name:this.listId()});
    });
    effect(() => {
      const title = this.lang.pick(
        'Shop Footballs & Handballs in Egypt | KORA®',
        'شراء كرات قدم وكرات يد في مصر | كورا',
      );
      const description = this.lang.pick(
        'Shop KORA match and training footballs and handballs in Egypt. Explore models, sizes, availability and prices in EGP.',
        'تسوق كرات قدم للمباريات والتدريب وكرات يد من كورا في مصر. تصفح الموديلات والمقاسات والتوفر والأسعار بالجنيه المصري.',
      );
      this.seo.catalog(title, description, !this.loading() && !this.error());
    });
    inject(DestroyRef).onDestroy(() => this.request?.unsubscribe());
  }

  protected toggleCompare(slug: string): void {
    const current = this.compared();
    if (current.includes(slug)) {
      this.compared.set(current.filter(value => value !== slug));
      this.analytics.comparisonItem(slug,'remove');
      if (current.length <= 2) this.comparisonOpen.set(false);
    } else if (current.length < this.compareLimit) {
      this.compared.set([...current, slug]);
      this.analytics.comparisonItem(slug,'add');
      this.comparisonOpen.set(false);
    }
  }

  protected toggleComparison(anchor: HTMLElement): void {
    if (this.compared().length < 2) return;
    this.comparisonOpen.update(open => !open);
    if (this.comparisonOpen()) {
      this.analytics.comparisonOpened(this.compared());
      anchor.scrollIntoView?.({ block: 'start', behavior: 'instant' });
    }
  }

  protected clearCompare(): void {
    this.compared().forEach(slug => this.analytics.comparisonItem(slug,'remove'));
    this.compared.set([]);
    this.comparisonOpen.set(false);
  }

  private listId(): string { return 'shop_' + (this.category() ?? 'all') + (this.featured() ? '_featured' : ''); }
  protected selectProduct(item: ProductSummary, index: number): void {
    this.analytics.ecommerce('select_item',[catalogItem(item.slug,item.category,index)],{item_list_id:this.listId(),item_list_name:this.listId()});
  }

  protected compareCount(): string {
    return new Intl.NumberFormat(this.lang.locale() === 'ar' ? 'ar-EG' : 'en-EG').format(this.compared().length);
  }

  protected retry(): void {
    if (this.loading()) return;
    if (this.cursor() === null) {
      this.items.set([]);
      this.seenCursors.clear();
    }
    this.fetchPage(
      this.lang.locale(),
      this.category(),
      this.featured(),
      this.cursor() ?? undefined,
    );
  }
  protected loadMore(): void {
    const cursor = this.cursor();
    if (!this.loading() && cursor !== null) {
      this.fetchPage(this.lang.locale(), this.category(), this.featured(), cursor);
    }
  }
  protected label(category: Category | undefined): string {
    return this.lang.pick(...categoryLabel(category));
  }
  protected price(item: ProductSummary): string {
    return formatRange(item.price, this.lang.locale());
  }
  protected message(error: StoreError): string {
    return this.lang.pick(...errorMessage(error));
  }

  private fetchPage(
    locale: StoreLocale,
    category: Category | undefined,
    featured: boolean,
    cursor?: string,
  ): void {
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api
      .catalog({ locale, limit: 12, category, featured: featured ? true : undefined, cursor })
      .subscribe({
        next: (page) => {
          this.items.update((items) => mergeCatalog(items, page.items));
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
