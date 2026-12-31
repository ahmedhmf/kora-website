import { afterNextRender, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontMedia } from '../storefront/storefront-media';
import { ProductSummary, StoreLocale } from '../storefront/storefront.models';
import { formatRange } from '../storefront/storefront-format';
import { drawPitch } from './pitch-camera';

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
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('scene');
  constructor() {
    const destroy = inject(DestroyRef);
    afterNextRender(() => {
      const canvas = this.canvas().nativeElement;
      const draw = () => {
        const {width,height} = canvas.getBoundingClientRect();
        // SSR, zero-sized/hidden containers and unavailable Canvas use CSS fallback.
        if (width < 1 || height < 1) return;
        try {
          const context = canvas.getContext('2d');
          if (!context) return;
          const ratio = Math.min(window.devicePixelRatio || 1, 1.5, 1800 / width, 1050 / height);
          canvas.width = Math.max(1,Math.round(width*ratio));
          canvas.height = Math.max(1,Math.round(height*ratio));
          context.setTransform(canvas.width/width,0,0,canvas.height/height,0,0);
          drawPitch(context,width,height);
          canvas.dataset['rendered'] = 'true';
        } catch { delete canvas.dataset['rendered']; }
      };
      draw();
      if (typeof ResizeObserver !== 'undefined') {
        const observer = new ResizeObserver(draw);
        observer.observe(canvas);
        destroy.onDestroy(() => observer.disconnect());
      }
    });
  }
  protected t(en: string, ar: string): string { return this.locale() === 'ar' ? ar : en; }
  protected price(item: ProductSummary): string { return formatRange(item.price,this.locale()); }
  protected productPath(item: ProductSummary): string { return this.t('/shop-preview/', '/ar/shop-preview/') + item.slug; }
  protected availability(item: ProductSummary): string {
    return item.availability === 'in_stock' ? this.t('In stock', 'متوفر') : this.t('Out of stock', 'غير متوفر');
  }
}
