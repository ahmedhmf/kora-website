import { inject, Injectable } from '@angular/core';
import { SeoService } from '../../core/seo/seo.service';
import { PageSeo, SITE_ORIGIN } from '../../core/seo/seo.config';
import { StorefrontApi } from './storefront-api';
import { StorefrontLanguage } from './storefront-language';
import { ProductDetail, ProductVariant } from './storefront.models';
import { displayMedia, primaryMedia } from './storefront-variant-media';
import { publicSpecifications } from './public-specifications';

export function storeAlternates(slug?: string) {
  const suffix = slug ? '/' + slug : '';
  return { en: '/shop' + suffix, ar: '/ar/shop' + suffix, 'x-default': '/shop' + suffix };
}
export function productSchema(product: ProductDetail, url: string, images: string[]) {
  // AggregateOffer describes the visible selectable variants, including their
  // public retail price range. No fabricated reviews, GTINs or shipping rates.
  const variants = product.variants.filter(v => v.price.currency === 'EGP' && Number.isSafeInteger(v.price.amountMinor) && v.price.amountMinor > 0);
  const prices = variants.map(v => v.price.amountMinor);
  const offers = variants.length === 1 ? {
    '@type': 'Offer', url, priceCurrency: 'EGP', price: (prices[0] / 100).toFixed(2),
    availability: 'https://schema.org/' + (variants[0].availability === 'in_stock' ? 'InStock' : 'OutOfStock'),
  } : {
    '@type': 'AggregateOffer', priceCurrency: 'EGP',
    lowPrice: (Math.min(...prices) / 100).toFixed(2), highPrice: (Math.max(...prices) / 100).toFixed(2),
    offerCount: prices.length,
    availability: 'https://schema.org/' + (variants.some(v => v.availability === 'in_stock') ? 'InStock' : 'OutOfStock'),
  };
  const specifications = publicSpecifications(product.specifications, product.locale);
  return {
    '@context': 'https://schema.org', '@type': 'Product', name: product.name, url,
    description: product.description || product.shortDescription || product.name,
    brand: { '@type': 'Brand', name: 'KORA' }, image: images,
    ...(variants.length === 1 && variants[0].gtin ? { gtin: variants[0].gtin } : {}),
    ...(prices.length ? { offers } : {}),
    ...(specifications.length ? { additionalProperty: specifications.map(spec => ({'@type':'PropertyValue',propertyID:spec.key,name:spec.label,value:spec.value})) } : {}),
  };
}

// Scoped to the shop shell; every update replaces prior route-specific metadata.
@Injectable()
export class StorefrontSeo {
  private readonly seo = inject(SeoService);
  private readonly api = inject(StorefrontApi);
  private readonly lang = inject(StorefrontLanguage);

  update(title: string, description: string, indexable = true): void {
    this.seo.apply({ title, description, indexable, language: this.lang.locale() });
  }
  catalog(title: string, description: string, indexable: boolean): void {
    const path = this.lang.shopPath();
    this.seo.apply({ title, description, indexable, language: this.lang.locale(),
      ...(indexable ? { alternates: storeAlternates() } : {}) }, indexable ? path : undefined);
  }
  product(detail: ProductDetail, selected?: ProductVariant, exactVariant = false): void {
    const path = this.lang.productPath(detail.slug);
    const gallery = displayMedia(detail, selected);
    const images = gallery.flatMap(image => {
      try { return [this.api.image(image.path)]; } catch { return []; }
    });
    const main = primaryMedia(gallery);
    const page: PageSeo = {
      title: detail.seoTitle.trim() || this.lang.pick(
        detail.name + ' | ' + (detail.category === 'football' ? 'Football' : detail.category === 'handball' ? 'Handball' : 'Sports Gear') + ' in Egypt | KORA®',
        detail.name + ' | ' + (detail.category === 'football' ? 'كرة قدم' : detail.category === 'handball' ? 'كرة يد' : 'معدات رياضية') + ' في مصر | كورا',
      ),
      description: detail.seoDescription.trim() || detail.shortDescription || detail.name,
      language: this.lang.locale(), alternates: storeAlternates(detail.slug),
      structuredData: productSchema(exactVariant && selected ? {...detail,variants:[selected]} : detail, SITE_ORIGIN + path, images),
    };
    if (main) {
      try { page.image = { path: '', absoluteUrl: this.api.image(main.path), alt: main.alt || detail.name, type: 'image/webp' }; } catch { /* invalid media is omitted */ }
    }
    this.seo.apply(page, path);
  }
}
