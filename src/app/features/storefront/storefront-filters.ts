import { ParamMap } from '@angular/router';
import { Category } from './storefront.models';

export const categories: readonly Category[] = ['football', 'handball', 'lifestyle'];

export function categoryFrom(params: ParamMap): Category | undefined {
  const value = params.get('category');
  return categories.find((category) => category === value);
}

export function featuredFrom(params: ParamMap): boolean {
  return params.get('featured') === 'true';
}

export function filterParams(category: Category | undefined, featured: boolean) {
  return { category: category ?? null, featured: featured ? 'true' : null };
}

export function categoryLabel(category: Category | undefined): [string, string] {
  switch (category) {
    case 'football':
      return ['Football', 'كرة القدم'];
    case 'handball':
      return ['Handball', 'كرة اليد'];
    case 'lifestyle':
      return ['Lifestyle', 'لايف ستايل'];
    default:
      return ['All products', 'كل المنتجات'];
  }
}
