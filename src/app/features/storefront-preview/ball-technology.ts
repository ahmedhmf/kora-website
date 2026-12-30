import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { CatalogImage, PublicSpecification, StoreLocale } from '../storefront/storefront.models';
import { StorefrontMedia } from '../storefront/storefront-media';

const LAYER_KEYS = ['outerMaterial', 'foam', 'bladder'] as const;
const TECHNOLOGY_KEYS = [...LAYER_KEYS, 'construction'];

@Component({
  selector: 'app-ball-technology',
  imports: [StorefrontMedia],
  templateUrl: './ball-technology.html',
  styleUrl: './ball-technology.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BallTechnology {
  readonly specs = input.required<PublicSpecification[]>();
  readonly locale = input.required<StoreLocale>();
  readonly productName = input.required<string>();
  readonly productSlug = input.required<string>();
  readonly image = input<CatalogImage | null>(null);
  protected readonly entries = computed(() => TECHNOLOGY_KEYS.flatMap(key => {
    const value = this.specs().find(spec => spec.key === key);
    return value ? [value] : [];
  }));
  protected readonly layers = computed(() => this.entries().filter(spec => spec.key !== 'construction'));
  protected readonly selected = linkedSignal({
    source: () => ({slug: this.productSlug(), entries: this.entries()}),
    computation: ({entries}) => entries[0]?.key ?? '',
  });
  protected pick(en: string, ar: string): string {
    return this.locale() === 'ar' ? ar : en;
  }
}
