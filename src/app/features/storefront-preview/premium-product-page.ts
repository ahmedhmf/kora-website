import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ProductPage } from '../storefront/product-page';
import { StorefrontSeo } from '../storefront/storefront-seo';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ProductFaq } from '../storefront/product-faq';
import { MerchandisingPanel } from '../storefront/merchandising';
import { ProductSummary } from '../storefront/storefront.models';
import { ReferralCode } from '../storefront/referral-code';
import { BallViewer } from './ball-viewer';
import { ShoppingDrawer } from './shopping-drawer';
import { BallTechnology } from './ball-technology';

@Component({
  selector: 'app-premium-product-page',
  imports: [RouterLink, StorefrontMedia, ProductFaq, MerchandisingPanel, BallViewer, ShoppingDrawer, BallTechnology],
  providers: [StorefrontSeo],
  templateUrl: './premium-product-page.html',
  styleUrls: ['../storefront/product-page.scss', './premium-product-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PremiumProductPage extends ProductPage {
  private readonly doc = inject(DOCUMENT);
  private readonly previewRoute = inject(ActivatedRoute);
  private readonly referral = inject(ReferralCode);
  private readonly purchaseButton = viewChild<ElementRef<HTMLButtonElement>>('purchaseButton');
  protected readonly viewer = signal<ProductSummary | null>(null);
  protected readonly showSticky = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly drawerAdded = signal(false);
  private drawerFocus: HTMLElement | null = null;
  private returnFocus: HTMLElement | null = null;
  protected readonly technology = computed(() => this.specifications().filter(s => ['construction','outerMaterial','foam','bladder'].includes(s.key)));
  protected readonly playing = computed(() => this.specifications().filter(s => ['playingSurface','intendedUse','resinCompatibility'].includes(s.key)));
  protected readonly primaryTechnologyImage = computed(() => this.media().find(image => image.primary) ?? this.media()[0] ?? null);
  protected readonly otherSpecs = computed(() => this.specifications().filter(s => ![...this.technology(),...this.playing()].some(x => x.key === s.key)));
  protected readonly galleryItem = computed<ProductSummary | null>(() => {
    const item = this.detail(), image = this.activeMedia();
    if (!item || !image || !item.variants.length) return null;
    const prices = item.variants.map(v => v.price.amountMinor);
    return {...item, image, availability: item.variants.some(v => v.availability === 'in_stock') ? 'in_stock' : 'out_of_stock',
      price: {currency:'EGP', minorUnitExponent:2, taxInclusive:true, minAmountMinor:Math.min(...prices), maxAmountMinor:Math.max(...prices)}};
  });
  constructor() {
    super();
    const root = this.doc.documentElement;
    const hadClass = root.classList.contains('kora-storefront-active');
    root.classList.add('kora-storefront-active');
    this.referral.capture(this.previewRoute.snapshot.queryParamMap.get('ref'));
    effect(() => {
      // Reset the modal and scroll when navigating between products on this route.
      this.detail()?.slug;
      this.viewer.set(null);
      this.drawerOpen.set(false);
      this.doc.scrollingElement?.scrollTo?.({top:0, behavior:'instant'});
    });
    effect(cleanup => {
      const button = this.purchaseButton()?.nativeElement;
      this.showSticky.set(false);
      if (!button || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(([entry]) => {
        this.showSticky.set(!entry.isIntersecting);
      }, {threshold: 0.1});
      observer.observe(button);
      cleanup(() => observer.disconnect());
    });
    inject(DestroyRef).onDestroy(() => {
      if (!hadClass) root.classList.remove('kora-storefront-active');
    });
  }
  protected previewPath(): string { return this.lang.pick('/shop-preview','/ar/shop-preview'); }
  protected localePath(locale: 'en' | 'ar'): string {
    return (locale === 'ar' ? '/ar/shop-preview/' : '/shop-preview/') + (this.previewRoute.snapshot.paramMap.get('slug') ?? '');
  }
  protected classicPath(): string { return this.lang.productPath(this.previewRoute.snapshot.paramMap.get('slug') ?? ''); }
  protected override addToCart(): void {
    super.addToCart();
    if (this.addResult() === 'ok') this.openDrawer(true);
  }
  protected openDrawer(added = false): void {
    this.drawerFocus = this.doc.activeElement as HTMLElement | null;
    this.drawerAdded.set(added);
    this.drawerOpen.set(true);
  }
  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    const target = this.drawerFocus;
    this.drawerFocus = null;
    queueMicrotask(() => {
      if (target?.isConnected) target.focus();
      else this.doc.querySelector<HTMLElement>('.premium-header .cart-trigger')?.focus();
    });
  }
  protected openViewer(): void {
    this.returnFocus = this.doc.activeElement as HTMLElement | null;
    this.viewer.set(this.galleryItem());
  }
  protected closeViewer(): void {
    this.viewer.set(null);
    const target = this.returnFocus;
    this.returnFocus = null;
    queueMicrotask(() => { if (target?.isConnected) target.focus(); });
  }
}
