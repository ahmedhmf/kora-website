import { ProductVariant } from './storefront.models';

export type VariantOption = { value: string | null; available: boolean };

export function isAvailable(variant: ProductVariant): boolean {
  return variant.availability === 'in_stock';
}

export function initialVariant(
  variants: ProductVariant[],
  previousId?: number,
): ProductVariant | undefined {
  return (
    variants.find((v) => v.productId === previousId && isAvailable(v)) ??
    variants.find(isAvailable) ??
    variants.find((v) => v.productId === previousId) ??
    variants[0]
  );
}

function options(variants: ProductVariant[], field: 'size' | 'color'): VariantOption[] {
  return [...new Set(variants.map((v) => v[field]))].map((value) => ({
    value,
    available: variants.some((v) => v[field] === value && isAvailable(v)),
  }));
}
export function sizeOptions(variants: ProductVariant[]): VariantOption[] {
  return options(variants, 'size');
}
export function colorOptions(variants: ProductVariant[], size: string | null): VariantOption[] {
  return options(
    variants.filter((v) => v.size === size),
    'color',
  );
}
export function chooseSize(
  variants: ProductVariant[],
  size: string | null,
  preferredColor: string | null,
): ProductVariant | undefined {
  const valid = variants.filter((v) => v.size === size && isAvailable(v));
  return valid.find((v) => v.color === preferredColor) ?? valid[0];
}
export function chooseColor(
  variants: ProductVariant[],
  size: string | null,
  color: string | null,
): ProductVariant | undefined {
  return variants.find((v) => v.size === size && v.color === color && isAvailable(v));
}
