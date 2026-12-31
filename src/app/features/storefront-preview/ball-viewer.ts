import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';
import { StorefrontApi } from '../storefront/storefront-api';
import { StorefrontMedia } from '../storefront/storefront-media';
import { CatalogImage, ProductSummary, StoreLocale } from '../storefront/storefront.models';
import { assignedMedia, displayMedia } from '../storefront/storefront-variant-media';
import { formatRange } from '../storefront/storefront-format';
import { resolveTurntable, TURNTABLE_CATALOG, wrappedFrame } from './turntable-frames';

@Component({
  selector: 'app-ball-viewer',
  imports: [RouterLink, StorefrontMedia],
  templateUrl: './ball-viewer.html',
  styleUrl: './ball-viewer.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BallViewer {
  readonly item = input.required<ProductSummary>();
  readonly locale = input.required<StoreLocale>();
  readonly dismissed = output<void>();
  readonly initialMediaId = input<string | null>(null);
  readonly variantId = input<number | null>(null);
  readonly showDetailsLink = input(true);
  private readonly api = inject(StorefrontApi);
  private readonly doc = inject(DOCUMENT);
  private readonly dialog = viewChild<ElementRef<HTMLDialogElement>>('dialog');
  private readonly catalog = inject(TURNTABLE_CATALOG);
  private generation = 0;
  private readonly preloads = new Map<HTMLImageElement, () => void>();
  private request?: Subscription;
  private pointer: {id:number; x:number; remaining:number} | null = null;
  private timer?: ReturnType<typeof setInterval>;
  private readonly destroyRef = inject(DestroyRef);
  protected readonly photos = signal<CatalogImage[]>([]);
  protected readonly spin = signal<CatalogImage[] | null>(null);
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly mode = signal<'photos'|'spin'>('photos');
  protected readonly index = signal(0);
  protected readonly zoomed = signal(false);
  protected readonly playing = signal(false);
  protected readonly preparing = signal(false);
  protected readonly spinIssue = signal(false);
  protected readonly reducedMotion = signal(false);
  protected readonly frames = computed(() => this.mode() === 'spin' ? this.spin() ?? [] : this.photos());
  protected readonly frame = computed(() => this.frames()[this.index()] ?? this.item().image);
  protected readonly variantLabel = computed(() => this.catalog[this.item().slug]?.label[this.locale()]);
  protected readonly price = computed(() => formatRange(this.item().price, this.locale()));
  protected readonly spinUrl = computed(() => this.mode() === 'spin' ? this.frameUrl(this.frame()) : null);

  constructor() {
    afterNextRender(() => {
      const dialog = this.dialog()?.nativeElement;
      dialog?.showModal();
      const query = this.doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)');
      if (query) {
        this.reducedMotion.set(query.matches);
        const changed = (event: MediaQueryListEvent) => { this.reducedMotion.set(event.matches); if (event.matches) this.stop(); };
        query.addEventListener('change', changed);
        this.destroyRef.onDestroy(() => query.removeEventListener('change', changed));
      }
    });
    effect(() => this.load(this.item(), this.locale(), this.variantId()));
    this.destroyRef.onDestroy(() => {
      this.request?.unsubscribe();
      this.stop();
      const dialog = this.dialog()?.nativeElement;
      this.cancelPreload();
      if (dialog?.open) dialog.close();
    });
  }

  protected t(en: string, ar: string): string { return this.locale() === 'ar' ? ar : en; }
  protected stopPlayback(): void { this.stop(); }
  protected close(): void {
    this.stop();
    this.cancelPreload();
    const dialog = this.dialog()?.nativeElement;
    if (dialog?.open) dialog.close();
    this.dismissed.emit();
  }
  protected cancel(event: Event): void { event.preventDefault(); this.close(); }
  protected backdrop(event: MouseEvent): void {
    if (event.target === this.dialog()?.nativeElement) this.close();
  }
  protected retry(): void { this.load(this.item(), this.locale(), this.variantId()); }
  protected productPath(): string { return this.t('/shop-preview/', '/ar/shop-preview/') + this.item().slug; }

  private load(item: ProductSummary, locale: StoreLocale, variantId:number | null): void {
    this.request?.unsubscribe();
    this.cancelPreload();
    this.stop();
    this.spinIssue.set(false);
    this.photos.set([item.image]);
    this.spin.set(null);
    this.mode.set('photos');
    this.index.set(0);
    this.zoomed.set(false);
    this.loading.set(true);
    this.failed.set(false);
    this.request = this.api.product(item.slug, locale).subscribe({
      next: product => {
        const variant=product.variants?.find(v=>v.productId===variantId);
        const assigned=assignedMedia(product,variant);
        const media = displayMedia(product,variant).filter(image => {
          try { this.api.image(image.path); return image.path.startsWith('/storefront/v1/products/' + item.slug + '/media/'); }
          catch { return false; }
        });
        this.photos.set(media.length ? Array.from(new Map(media.map(image => [image.id, image])).values()) : [item.image]);
        const initial = this.photos().findIndex(image => image.id === this.initialMediaId());
        this.index.set(Math.max(0, initial));
        // A model-wide rotation is not proof of the selected variant's colour.
        const resolved = assigned.length ? null : resolveTurntable(media, this.catalog[item.slug]);
        this.spin.set(resolved);
        // Keep photos visible until the shopper explicitly activates the complete rotation.
        this.loading.set(false);
      },
      error: () => { this.loading.set(false); this.failed.set(true); },
    });
  }

  protected async switchMode(mode: 'photos'|'spin'): Promise<void> {
    this.stop();
    this.cancelPreload();
    this.index.set(0);
    this.zoomed.set(false);
    if (mode === 'photos') { this.mode.set('photos'); return; }
    const frames = this.spin();
    if (!frames) return;
    this.mode.set('photos');
    this.preparing.set(true);
    this.spinIssue.set(false);
    const generation = this.generation;
    try {
      // Small, fixed-size images and bounded parallel downloads, only on request.
      for (let i=0; i<frames.length; i+=4) {
        if (generation !== this.generation) return;
        await Promise.all(frames.slice(i,i+4).map(frame => this.preload(this.frameUrl(frame))));
      }
      if (generation === this.generation) this.mode.set('spin');
    } catch {
      if (generation === this.generation) { this.cancelPreload(); this.spinIssue.set(true); }
    } finally {
      if (generation === this.generation) this.preparing.set(false);
    }
  }
  private frameUrl(frame: CatalogImage): string { return this.api.image(frame.path) + '?w=640'; }
  private preload(url: string): Promise<void> {
    return new Promise((resolve,reject) => {
      const image = this.doc.createElement('img');
      image.crossOrigin = 'anonymous';
      image.referrerPolicy = 'no-referrer';
      let settled = false;
      const finish = (ok: boolean) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        image.onload = null; image.onerror = null;
        this.preloads.delete(image);
        if (ok) resolve(); else reject(new Error('Turntable image unavailable'));
      };
      const cancel = () => { finish(false); image.removeAttribute('src'); };
      const timeout = setTimeout(cancel, 12000);
      this.preloads.set(image,cancel);
      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      image.src = url;
    });
  }
  private cancelPreload(): void {
    this.generation++;
    // Abort and settle stale requests, including their timeouts.
    for (const cancel of this.preloads.values()) cancel();
    this.preloads.clear();
    this.preparing.set(false);
  }
  protected onSpinError(): void {
    this.stop();
    this.mode.set('photos');
    this.index.set(0);
    this.spinIssue.set(true);
  }
  private advance(delta: number): void {
    this.index.update(index => wrappedFrame(index, delta, this.frames().length));
  }
  protected step(delta: number): void { this.stop(); this.advance(delta); }
  protected select(index: number): void { this.stop(); this.index.set(index); }
  protected toggleZoom(): void { this.stop(); this.zoomed.update(value => !value); }
  protected reset(): void { this.stop(); this.index.set(0); this.zoomed.set(false); }
  protected togglePlay(): void {
    if (this.playing()) { this.stop(); return; }
    if (this.mode() !== 'spin' || this.reducedMotion() || !this.spin()) return;
    this.playing.set(true);
    this.timer = setInterval(() => this.advance(1), Math.max(50, Math.round(3600 / this.frames().length)));
  }
  private stop(): void {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    this.playing.set(false);
  }
  protected key(event: KeyboardEvent): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      this.step(event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'Home') {
      event.preventDefault(); this.reset();
    }
  }
  protected startDrag(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary || this.frames().length < 2) return;
    this.stop();
    this.pointer = {id:event.pointerId, x:event.clientX, remaining:0};
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }
  protected drag(event: PointerEvent): void {
    const pointer = this.pointer;
    if (!pointer || pointer.id !== event.pointerId) return;
    pointer.remaining += pointer.x - event.clientX;
    pointer.x = event.clientX;
    const pixels = this.mode() === 'spin' ? 12 : 70;
    const delta = Math.trunc(pointer.remaining / pixels);
    if (delta) { pointer.remaining -= delta * pixels; this.advance(delta); }
  }
  protected endDrag(event: PointerEvent): void {
    if (this.pointer?.id === event.pointerId) this.pointer = null;
  }
}
