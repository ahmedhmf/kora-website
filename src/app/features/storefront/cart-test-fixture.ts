import { ProductDetail } from './storefront.models';

export const product = (
  slug = 'fixture',
  locale: 'en' | 'ar' = 'en',
  firstId = 1,
): ProductDetail => ({
  slug,
  locale,
  market: 'EG',
  category: 'football',
  featured: false,
  name: locale === 'ar' ? 'منتج تجريبي' : 'Test fixture',
  shortDescription: '',
  description: '',
  seoTitle: '',
  seoDescription: '',
  variants: [
    {
      productId: firstId,
      size: '5',
      color: 'Red',
      price: { amountMinor: 100000, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
      availability: 'in_stock', maxOrderQuantity: 20,
    },
    {
      productId: firstId + 1,
      size: '5',
      color: 'Blue',
      price: { amountMinor: 150000, currency: 'EGP', minorUnitExponent: 2, taxInclusive: true },
      availability: 'in_stock', maxOrderQuantity: 20,
    },
  ],
  media: [
    {
      id: 'a0b00000-0000-4000-8000-000000000001',
      alt: 'Test',
      path: '/storefront/v1/products/' + slug + '/media/a0b00000-0000-4000-8000-000000000001',
      primary: true,
    },
  ],
});
