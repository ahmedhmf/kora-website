import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { StorefrontApi } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';

@Component({
  selector: 'app-store-media',
  template: `
    @if (url(); as src) {
      @if (failed() !== src) {
        <img
          [src]="src"
          [attr.srcset]="srcset()"
          [attr.sizes]="srcset() ? sizes() : null"
          [attr.width]="dimensions()?.width ?? null"
          [attr.height]="dimensions()?.height ?? null"
          [alt]="alt()"
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          [attr.fetchpriority]="eager() ? 'high' : 'auto'"
          decoding="async"
          crossorigin="anonymous"
          referrerpolicy="no-referrer"
          (error)="onError(src,$event)"
        />
      } @else {
        <ng-container *ngTemplateOutlet="fallback" />
      }
    } @else {
      <ng-container *ngTemplateOutlet="fallback" />
    }
    <ng-template #fallback>
      <div
        class="fallback"
        [attr.role]="alt() ? 'img' : null"
        [attr.aria-label]="alt() ? lang.pick('Image unavailable', 'الصورة غير متاحة') : null"
      >
        <img src="/assets/kora/Logomark.svg" alt="" aria-hidden="true" />
      </div>
    </ng-template>
  `,
  imports: [NgTemplateOutlet],
  styles: `
    :host {
      display: block;
      width: 100%;
      height: 100%;
      min-width: 0;
      min-height: 0;
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
    }
    .fallback {
      display: grid;
      place-items: center;
      width: 100%;
      height: 100%;
    }
    .fallback img {
      width: 24%;
      max-width: 74px;
      height: auto;
      opacity: 0.24;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorefrontMedia {
  private readonly api = inject(StorefrontApi);
  protected readonly lang = inject(StorefrontLanguage);
  readonly path = input<string | null>(null);
  readonly alt = input('');
  readonly eager = input(false);
  readonly width = input<number | undefined>();
  readonly height = input<number | undefined>();
  readonly sizes = input('100vw');
  private readonly failedVariant = signal<string | null>(null);
  protected readonly dimensions = computed(() => {
    const width=this.width(),height=this.height();
    return typeof width==='number' && typeof height==='number' && Number.isInteger(width) && Number.isInteger(height)
      && width>=64 && width<=2400 && height>=64 && height<=2400 ? {width,height} : null;
  });
  protected readonly srcset = computed(() => {
    const url=this.url(),dims=this.dimensions();
    if(!url||!dims||this.failedVariant()===url)return null;
    const candidates=[320,640,960,1280].filter(w=>w<dims.width).map(w=>url+'?w='+w+' '+w+'w');
    return candidates.length ? [...candidates,url+' '+dims.width+'w'].join(', ') : null;
  });
  protected onError(src:string,event:Event) {
    const current=(event.target as HTMLImageElement | null)?.currentSrc;
    // Retry with the approved original if a resized URL fails, including
    // mixed frontend/backend deployments and a temporarily busy resize worker.
    if(this.srcset() && current && current!==src){this.failedVariant.set(src);return;}
    this.failed.set(src);
  }
  protected readonly failed = signal<string | null>(null);
  protected readonly url = computed(() => {
    const path = this.path();
    if (!path) return null;
    try {
      return this.api.image(path);
    } catch {
      return null;
    }
  });
}
