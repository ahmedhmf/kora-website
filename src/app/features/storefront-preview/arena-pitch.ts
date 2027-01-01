import { afterNextRender, ChangeDetectionStrategy, Component, computed, DestroyRef, ElementRef, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { StorefrontMedia } from '../storefront/storefront-media';
import { BallRotation, CatalogImage, ProductDetail, ProductSummary, ProductVariant, StoreLocale } from '../storefront/storefront.models';
import { formatEgp, formatRange } from '../storefront/storefront-format';
import { assignedMedia, displayMedia, primaryMedia } from '../storefront/storefront-variant-media';
import { orderableQuantity } from '../storefront/storefront-cart';
import { drawPitch } from './pitch-camera';

interface BallLayer {
  key:string;
  image: CatalogImage | null;
  rotation?:BallRotation;
  variants: ProductVariant[];
}

// A layer uses the exact representative SKU's media, never another colour's GIF.
export function ballLayer(item:ProductSummary,detail:ProductDetail|undefined|null,variant?:ProductVariant):BallLayer {
  const image=variant && detail
    ? primaryMedia(displayMedia(detail,variant)) ?? null
    : primaryMedia(detail?.media??[]) ?? item.image;
  return {key:variant?String(variant.productId):item.slug,image,rotation:variant?.rotation,variants:variant?[variant]:[]};
}
const colourKey = (variant: ProductVariant) => variant.color?.trim().toLowerCase() || '';

// Sizes and other non-colour options remain purchasable SKUs, not separate balls.
// Unspecified colours do not create an additional visual when named colours exist.
export function modelBallLayers(item: ProductSummary, detail?: ProductDetail): BallLayer[] {
  const variants = detail?.variants ?? [];
  if (!variants.length) return [ballLayer(item,detail)];
  const groups = new Map<string,ProductVariant[]>();
  for (const variant of variants) {
    const key = colourKey(variant);
    if (!key) continue;
    const group = groups.get(key) ?? [];
    group.push(variant);
    groups.set(key,group);
  }
  if (!groups.size) groups.set('',variants);
  return [...groups.entries()].map(([key,group]) => {
    // Prefer a SKU with its own media within this colour; preserve API order otherwise.
    const representative = group.find(v => v.rotation || assignedMedia(detail,v).length) ?? group[0];
    const layer = ballLayer(item,detail,representative);
    return {...layer,key:key || item.slug,variants:[representative,...group.filter(v=>v!==representative)]};
  });
}
export function ballLayers(item: ProductSummary, detail?: ProductDetail): BallLayer[] {
  return modelBallLayers(item,detail).slice(1);
}

// Count distinct shopper-facing options, not SKU combinations or stock units.
export function variantOptionsLabel(variants: ProductVariant[], locale: StoreLocale): string {
  const count = (values: (string | null)[]) => new Set(
    values.map(value => value?.trim().toLowerCase()).filter(Boolean),
  ).size;
  const colors = count(variants.map(variant => variant.color));
  const sizes = count(variants.map(variant => variant.size));
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-EG');
  const label = (n: number, singular: string, plural: string, arabic: string) =>
    locale === 'ar' ? arabic + ': ' + number.format(n) : number.format(n) + ' ' + (n === 1 ? singular : plural);
  return [
    colors ? label(colors,'colour','colours','الألوان') : '',
    sizes ? label(sizes,'size','sizes','المقاسات') : '',
  ].filter(Boolean).join(' · ');
}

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
  readonly lineupDetails = input<ReadonlyMap<string,ProductDetail>>(new Map());
  private readonly colourLayers = computed(() => new Map(this.arena().map(item => [item.slug,modelBallLayers(item,this.lineupDetails().get(item.slug))])));
  protected readonly front = computed(() => new Map([...this.colourLayers()].map(([slug,layers]) => [slug,layers[0]])));
  protected readonly layers = computed(() => new Map([...this.colourLayers()].map(([slug,layers]) => [slug,layers.slice(1)])));
  readonly variantItem = input<ProductSummary | null>(null);
  readonly variantDetail = input<ProductDetail | null>(null);
  readonly variants = input<ProductVariant[]>([]);
  readonly loading = input(false);
  readonly hasItems = input(false);
  readonly error = input(false);
  readonly variantsRequested = output<ProductSummary>();
  readonly variantShop = output<ProductVariant>();
  readonly layerShop = output<{item:ProductSummary;variant:ProductVariant}>();
  protected layerLabel(item: ProductSummary, layer: BallLayer): string {
    return item.name + ' · ' + (layer.variants.length === 1 ? this.variantLabel(layer.variants[0]) : layer.variants[0]?.color || this.t('Standard','قياسي')) +
      ' · ' + (layer.variants.length === 1 && this.canShop(layer.variants[0]) ? this.t('Quick shop','تسوق سريع') : this.t('Show variants','اعرض الخيارات'));
  }
  protected selectLayer(item: ProductSummary, layer: BallLayer): void {
    if (layer.variants.length === 1 && this.canShop(layer.variants[0])) {
      this.layerShop.emit({item,variant:layer.variants[0]});
    } else this.variantsRequested.emit(item);
  }
  protected variantSummary(item: ProductSummary): string {
    return variantOptionsLabel(this.lineupDetails().get(item.slug)?.variants ?? [],this.locale());
  }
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
  protected variantImage(variant:ProductVariant) { return primaryMedia(assignedMedia(this.variantDetail(),variant)); }
  protected variantPhoto(item:ProductSummary,variant:ProductVariant){return ballLayer(item,this.variantDetail(),variant).image;}
  protected variantLabel(variant: ProductVariant): string {
    return [variant.size ? this.t('Size ','مقاس ') + variant.size : '',variant.color].filter(Boolean).join(' · ') || this.t('Standard','قياسي');
  }
  protected variantPrice(variant: ProductVariant): string { return formatEgp(variant.price.amountMinor,this.locale()); }
  protected canShop(variant: ProductVariant): boolean { return (orderableQuantity(variant) ?? 0) > 0; }
  protected availability(item: ProductSummary): string {
    return item.availability === 'in_stock' ? this.t('In stock', 'متوفر') : this.t('Out of stock', 'غير متوفر');
  }
}
