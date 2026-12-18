import { describe, expect, it } from 'vitest';
import { ProductVariant } from './storefront.models';
import {
  chooseColor,
  chooseSize,
  colorOptions,
  initialVariant,
  sizeOptions,
} from './storefront-variants';

const variant = (
  productId: number,
  size: string | null,
  color: string | null,
  stock: boolean,
): ProductVariant => ({
  productId,
  size,
  color,
  price: {
    amountMinor: productId * 10000,
    currency: 'EGP',
    minorUnitExponent: 2,
    taxInclusive: true,
  },
  availability: stock ? 'in_stock' : 'out_of_stock',
});
const variants = [
  variant(1, '5', 'Red', false),
  variant(2, '5', 'Black', true),
  variant(3, '4', 'Blue', true),
  variant(4, '4', 'Black', true),
  variant(5, '3', null, false),
];

describe('real SKU variant selection', () => {
  it('initializes to an in-stock SKU, preserves a valid previous selection and handles no or sold-out variants', () => {
    expect(initialVariant(variants)?.productId).toBe(2);
    expect(initialVariant(variants, 4)?.productId).toBe(4);
    expect(initialVariant(variants, 1)?.productId).toBe(2);
    expect(initialVariant([variants[0], variants[4]])?.productId).toBe(1);
    expect(initialVariant([])).toBeUndefined();
  });
  it('lists existing options only; colors depend on the selected size', () => {
    expect(sizeOptions(variants)).toEqual([
      { value: '5', available: true },
      { value: '4', available: true },
      { value: '3', available: false },
    ]);
    expect(colorOptions(variants, '5')).toEqual([
      { value: 'Red', available: false },
      { value: 'Black', available: true },
    ]);
    expect(colorOptions(variants, '3')).toEqual([{ value: null, available: false }]);
  });
  it('selects an existing available SKU and never synthesizes unavailable combinations', () => {
    expect(chooseSize(variants, '4', 'Black')?.productId).toBe(4);
    expect(chooseSize(variants, '4', 'Red')?.productId).toBe(3);
    expect(chooseSize(variants, '3', null)).toBeUndefined();
    expect(chooseColor(variants, '5', 'Blue')).toBeUndefined();
    expect(chooseColor(variants, '5', 'Red')).toBeUndefined();
    expect(chooseColor(variants, '4', 'Blue')?.productId).toBe(3);
  });
  it('supports a simple product with unspecified size/color', () => {
    const single = variant(10, null, null, true);
    expect(initialVariant([single])).toEqual(single);
    expect(chooseColor([single], null, null)).toEqual(single);
  });
});
