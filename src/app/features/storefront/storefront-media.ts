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
          [alt]="alt()"
          [attr.loading]="eager() ? 'eager' : 'lazy'"
          [attr.fetchpriority]="eager() ? 'high' : 'auto'"
          decoding="async"
          crossorigin="anonymous"
          referrerpolicy="no-referrer"
          (error)="failed.set(src)"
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
