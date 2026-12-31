import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StorefrontApi, StoreError, storeError } from '../storefront/storefront-api';
import { StorefrontCart } from '../storefront/storefront-cart';
import { StorefrontLanguage } from '../storefront/storefront-language';
import { ArenaPitch } from './arena-pitch';
import { BallViewer } from './ball-viewer';
import { ShoppingDrawer } from './shopping-drawer';
import { BallAdvisor } from './ball-advisor';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ReferralCode } from '../storefront/referral-code';
import { Category, ProductSummary, StoreLocale } from '../storefront/storefront.models';
import { categories, categoryLabel } from '../storefront/storefront-filters';
import { formatRange, mergeCatalog } from '../storefront/storefront-format';
import { errorMessage } from '../storefront/storefront-errors';

@Component({
  selector: 'app-arena-page',
  imports: [RouterLink, StorefrontMedia, ArenaPitch, BallViewer, ShoppingDrawer, BallAdvisor],
  templateUrl: './arena-page.html',
  styleUrls: ['./arena-page.scss','./arena-shopping.scss','./arena-advisor.scss','./arena-stadium.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArenaPage {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(StorefrontApi);
  private readonly language = inject(StorefrontLanguage);
  private readonly cart = inject(StorefrontCart);
  private readonly doc = inject(DOCUMENT);
  private readonly referral = inject(ReferralCode);
  protected readonly locale: StoreLocale = this.route.snapshot.data['language'] === 'ar' ? 'ar' : 'en';
  protected readonly categories = [undefined, ...categories];
  protected readonly category = signal<Category | undefined>(undefined);
  protected readonly items = signal<ProductSummary[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<StoreError | null>(null);
  protected readonly cursor = signal<string | null>(null);
  protected readonly selectedSlug = signal<string | null>(null);
  protected readonly viewedItem = signal<ProductSummary | null>(null);
  protected readonly drawerOpen = signal(false);
  protected readonly quickItem = signal<ProductSummary | null>(null);
  protected readonly preferredVariantId = signal<number | null>(null);
  protected readonly preferredPriceMinor = signal<number | null>(null);
  protected readonly advisorOpen = signal(false);
  private advisorFocus: HTMLElement | null = null;
  private drawerFocus: HTMLElement | null = null;
  private returnFocus: HTMLElement | null = null;
  protected readonly lineupOffset = signal(0);
  protected readonly arena = computed(() => this.items().slice(this.lineupOffset(), this.lineupOffset() + 3));
  protected readonly canNext = computed(() => this.lineupOffset() + 3 < this.items().length || this.cursor() !== null);
  protected readonly selected = computed(() => this.arena().find(item => item.slug === this.selectedSlug()) ?? this.arena()[0]);
  protected readonly count = this.cart.count;
  private request?: Subscription;
  private readonly seenCursors = new Set<string>();

  constructor() {
    // Match the existing shared cart/checkout language, but do not alter any shop route.
    this.language.set(this.locale);
    this.referral.capture(this.route.snapshot.queryParamMap.get('ref'));
    const root = this.doc.documentElement;
    const hadClass = root.classList.contains('kora-storefront-active');
    root.classList.add('kora-storefront-active');
    this.doc.scrollingElement?.scrollTo?.({top: 0, behavior: 'instant'});
    effect(() => {
      const category = this.category();
      this.request?.unsubscribe();
      this.items.set([]);
      this.cursor.set(null);
      this.selectedSlug.set(null);
      this.lineupOffset.set(0);
      this.seenCursors.clear();
      this.fetchPage(category);
    });
    inject(DestroyRef).onDestroy(() => {
      this.request?.unsubscribe();
      if (!hadClass) root.classList.remove('kora-storefront-active');
    });
  }

  protected t(en: string, ar: string): string { return this.locale === 'ar' ? ar : en; }
  protected label(category: Category | undefined): string { return this.t(...categoryLabel(category)); }
  protected price(item: ProductSummary): string { return formatRange(item.price, this.locale); }
  protected productPath(item: ProductSummary): string { return this.t('/shop-preview/', '/ar/shop-preview/') + item.slug; }
  protected select(category: Category | undefined): void { this.category.set(category); }
  protected spotlight(item: ProductSummary): void { this.selectedSlug.set(item.slug); }
  protected openDrawer(item: ProductSummary | null = null): void {
    this.drawerFocus = this.doc.activeElement as HTMLElement | null;
    this.quickItem.set(item);
    this.preferredVariantId.set(null);
    this.preferredPriceMinor.set(null);
    this.drawerOpen.set(true);
  }
  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    this.quickItem.set(null);
    this.preferredVariantId.set(null);
    this.preferredPriceMinor.set(null);
    const target = this.drawerFocus;
    this.drawerFocus = null;
    queueMicrotask(() => { if (target?.isConnected) target.focus(); });
  }
  protected openAdvisor(): void {
    this.advisorFocus = this.doc.activeElement as HTMLElement | null;
    this.advisorOpen.set(true);
  }
  protected closeAdvisor(): void {
    this.advisorOpen.set(false);
    const target = this.advisorFocus;
    this.advisorFocus = null;
    queueMicrotask(() => { if (target?.isConnected) target.focus(); });
  }
  protected shopRecommendation(event: {item:ProductSummary;variantId:number;priceMinor:number}): void {
    this.drawerFocus = this.advisorFocus;
    this.advisorFocus = null;
    this.advisorOpen.set(false);
    this.quickItem.set(event.item);
    this.preferredVariantId.set(event.variantId);
    this.preferredPriceMinor.set(event.priceMinor);
    this.drawerOpen.set(true);
  }
  protected openViewer(item: ProductSummary): void {
    this.returnFocus = this.doc.activeElement as HTMLElement | null;
    this.viewedItem.set(item);
  }
  protected closeViewer(): void {
    this.viewedItem.set(null);
    const target = this.returnFocus;
    this.returnFocus = null;
    queueMicrotask(() => { if (target?.isConnected) target.focus(); });
  }
  protected availability(item: ProductSummary): string {
    return item.availability === 'in_stock' ? this.t('In stock', 'متوفر') : this.t('Out of stock', 'غير متوفر');
  }
  protected message(error: StoreError): string { return this.t(...errorMessage(error)); }
  protected retry(): void {
    if (!this.loading()) this.fetchPage(this.category(), this.cursor() ?? undefined);
  }
  protected previousLineup(): void {
    this.lineupOffset.update(offset => Math.max(0, offset - 3));
    this.selectedSlug.set(null);
  }
  protected nextLineup(): void {
    if (this.loading()) return;
    if (this.lineupOffset() + 3 < this.items().length) {
      this.lineupOffset.update(offset => offset + 3);
      this.selectedSlug.set(null);
    } else if (this.cursor() !== null) {
      this.fetchPage(this.category(), this.cursor()!, true);
    }
  }
  protected number(value: number): string {
    return new Intl.NumberFormat(this.t('en-EG', 'ar-EG')).format(value);
  }
  private fetchPage(category: Category | undefined, cursor?: string, advance = false): void {
    this.loading.set(true);
    this.error.set(null);
    this.request = this.api.catalog({locale:this.locale, category, limit:12, cursor}).subscribe({
      next: page => {
        const before = this.items().length;
        const offset = this.lineupOffset();
        this.items.update(items => mergeCatalog(items, page.items));
        // Never skip products previously hidden by a partially filled lineup.
        if (advance && before >= offset + 3 && this.items().length > offset + 3) {
          this.lineupOffset.set(offset + 3);
          this.selectedSlug.set(null);
        }
        if (page.nextCursor !== null && (page.nextCursor === cursor || this.seenCursors.has(page.nextCursor))) {
          this.cursor.set(null);
          this.error.set('unexpected');
        } else {
          if (cursor !== undefined) this.seenCursors.add(cursor);
          this.cursor.set(page.nextCursor);
        }
        this.loading.set(false);
        // Some catalog pages contain only duplicates or no matching items.
        // Leave the next cursor available rather than trapping the shopper.
      },
      error: error => {
        this.error.set(storeError(error));
        this.loading.set(false);
      },
    });
  }
}
