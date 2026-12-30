import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CART_STORAGE_KEY, restoreCart, StorefrontCart, liveSnapshot } from './storefront-cart';
import { resolveCartLine } from './storefront-cart-validation';

import { product } from './cart-test-fixture';

describe('storefront cart state and persistence', () => {
  beforeEach(() => {
    localStorage.removeItem(CART_STORAGE_KEY);
    TestBed.configureTestingModule({});
  });
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.removeItem(CART_STORAGE_KEY);
  });

  it('adds every bundle component atomically and rejects the whole set when a SKU exceeds stock',()=>{
    const cart=TestBed.inject(StorefrontCart),detail=product();
    const [a,b]=detail.variants;
    const one={slug:detail.slug,productId:a.productId,quantity:1,snapshot:{...liveSnapshot(detail,a)!,maxOrderQuantity:2}};
    const two={slug:detail.slug,productId:b.productId,quantity:1,snapshot:{...liveSnapshot(detail,b)!,maxOrderQuantity:1}};
    expect(cart.addComponents([one,two])).toBe('ok');
    const before=cart.quoteItems();
    expect(cart.addComponents([one,two])).toBe('stock-limit');
    expect(cart.quoteItems()).toEqual(before);
    expect(cart.addComponents([one,one])).toBe('invalid');
    expect(cart.quoteItems()).toEqual(before);
  });

  it('consolidates identical SKUs but keeps actual variant IDs separate', () => {
    const cart = TestBed.inject(StorefrontCart);
    const detail = product();
    expect(cart.add(detail, 1, 2)).toBe('ok');
    expect(cart.add(detail, 1, 3)).toBe('ok');
    expect(cart.add(detail, 2, 1)).toBe('ok');
    expect(cart.count()).toBe(6);
    expect(cart.quoteItems()).toEqual([
      { slug: 'fixture', productId: 1, quantity: 5 },
      { slug: 'fixture', productId: 2, quantity: 1 },
    ]);
    expect(restoreCart(localStorage.getItem(CART_STORAGE_KEY))).toEqual(cart.lines());
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(100000);
    expect(cart.setQuantity(1, 1)).toBe('ok');
    expect(cart.count()).toBe(2);
    cart.remove(2);
    cart.remove(1);
    expect(cart.count()).toBe(0);
    expect(restoreCart(localStorage.getItem(CART_STORAGE_KEY))).toEqual([]);
  });

  it('enforces total and distinct SKU limits and rejects unavailable or invalid selections', () => {
    const cart = TestBed.inject(StorefrontCart);
    const detail = product();
    expect(cart.add(detail, 1, 19)).toBe('ok');
    expect(cart.capacityFor(2)).toBe(1);
    expect(cart.add(detail, 2, 2)).toBe('item-limit');
    expect(cart.add(detail, 2, 1)).toBe('ok');
    expect(cart.setQuantity(1, 20)).toBe('item-limit');
    expect(cart.add(detail, 3, 1)).toBe('unavailable');
    expect(cart.add(detail, 1, 0)).toBe('invalid');
    expect(cart.add(detail, 1, 1.5)).toBe('invalid');
    cart.remove(1);
    cart.remove(2);
    for (let i = 1; i <= 10; i++)
      expect(cart.add(product('fixture-' + i, 'en', i), i, 1)).toBe('ok');
    expect(cart.capacityFor(11)).toBe(0);
    expect(cart.add(product('fixture-11', 'en', 11), 11, 1)).toBe('variant-limit');
    expect(cart.add(product('fixture-1', 'en', 1), 1, 1)).toBe('ok');
    expect(cart.lines().length).toBe(10);
  });

  it('limits each SKU across repeated adds and quantity changes, and handles reduced stock', () => {
    const cart = TestBed.inject(StorefrontCart);
    const detail = product();
    detail.variants[0].maxOrderQuantity = 2;
    expect(cart.add(detail, 1, 3)).toBe('stock-limit');
    expect(cart.add(detail, 1, 1)).toBe('ok');
    expect(cart.add(detail, 1, 1)).toBe('ok');
    expect(cart.add(detail, 1, 1)).toBe('stock-limit');
    expect(cart.setQuantity(1, 3)).toBe('stock-limit');
    expect(cart.add(detail, 2, 1)).toBe('ok');
    detail.variants[0].maxOrderQuantity = 1;
    const view = resolveCartLine(cart.lines()[0], {detail});
    expect(view.status).toBe('stock_limit');
    expect(cart.count()).toBe(3);
    cart.refreshSnapshots([{slug: 'fixture', productId: 1, snapshot: view.current!}]);
    expect(cart.setQuantity(1, 1)).toBe('ok');
    expect(resolveCartLine(cart.lines()[0], {detail}).status).toBe('ready');
    expect(cart.setQuantity(1, 2)).toBe('stock-limit');
    delete detail.variants[0].maxOrderQuantity;
    expect(cart.add(detail, 1, 1)).toBe('unavailable');
    expect(resolveCartLine(cart.lines()[0], {detail}).status).toBe('unverified');
  });

  it('restores a saved cart and sanitizes malformed data without retaining unknown fields or invalid media', () => {
    const saved = JSON.stringify({
      version: 1,
      lines: [
        {
          slug: 'fixture',
          productId: 1,
          quantity: 2,
          snapshot: {
            locale: 'en',
            name: 'Test',
            size: '5',
            color: 'Red',
            unitPriceMinor: 100000,
            imagePath: 'https://evil.invalid/image',
            imageAlt: 'Test',
            privateData: 'secret',
          },
          phone: '123',
        },
        { slug: 'fixture', productId: 1, quantity: 3 },
        { slug: 'fixture', productId: 2, quantity: 4 },
        { slug: '../private', productId: 3, quantity: 1 },
        { slug: 'fixture', productId: 4, quantity: -1 },
        { slug: 'fixture', productId: 5, quantity: 21 },
      ],
    });
    localStorage.setItem(CART_STORAGE_KEY, saved);
    const cart = TestBed.inject(StorefrontCart);
    expect(cart.count()).toBe(9);
    expect(cart.lines().length).toBe(2);
    expect(cart.lines()[0].snapshot?.imagePath).toBeNull();
    expect(JSON.stringify(cart.lines())).not.toContain('privateData');
    expect(JSON.stringify(cart.lines())).not.toContain('phone');
    expect(restoreCart('broken')).toEqual([]);
    expect(restoreCart(JSON.stringify({ version: 2, lines: [] }))).toEqual([]);
  });

  it('ignores browser persistence on the server', () => {
    localStorage.setItem(
      CART_STORAGE_KEY,
      JSON.stringify({ version: 1, lines: [{ slug: 'fixture', productId: 1, quantity: 2 }] }),
    );
    TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
    const cart = TestBed.inject(StorefrontCart);
    expect(cart.lines()).toEqual([]);
    expect(cart.count()).toBe(0);
  });

  it('keeps a usable memory cart when local storage writes fail', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage disabled');
    });
    const cart = TestBed.inject(StorefrontCart);
    expect(cart.add(product(), 1, 1)).toBe('ok');
    expect(cart.count()).toBe(1);
    expect(cart.persistent()).toBe(false);
  });

  it('preserves last-seen price during revalidation until shopper accepts the update', () => {
    const cart = TestBed.inject(StorefrontCart);
    cart.add(product(), 1, 1);
    const detail = product('fixture', 'ar');
    detail.variants[0].price.amountMinor = 125000;
    const view = resolveCartLine(cart.lines()[0], { detail });
    expect(view.status).toBe('ready');
    expect(view.priceChanged).toBe(true);
    const updates = [{ slug: 'fixture', productId: 1, snapshot: view.current! }];
    cart.refreshSnapshots(updates);
    expect(cart.lines()[0].snapshot?.locale).toBe('ar');
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(100000);
    expect(resolveCartLine(cart.lines()[0], { detail }).priceChanged).toBe(true);
    cart.refreshSnapshots(updates, true);
    expect(cart.lines()[0].snapshot?.unitPriceMinor).toBe(125000);
    expect(resolveCartLine(cart.lines()[0], { detail }).priceChanged).toBe(false);
  });

  it('distinguishes removed SKU, sold out, listing unavailable, temporary failure and unchecked state', () => {
    const cart = TestBed.inject(StorefrontCart);
    const detail = product();
    cart.add(detail, 1, 1);
    const line = cart.lines()[0];
    expect(resolveCartLine(line, undefined).status).toBe('checking');
    expect(resolveCartLine(line, { detail: { ...detail, variants: [] } }).status).toBe(
      'unavailable',
    );
    expect(resolveCartLine(line, { error: 'unavailable' }).status).toBe('unavailable');
    expect(resolveCartLine(line, { error: 'network' }).status).toBe('unverified');
    detail.variants[0].availability = 'out_of_stock';
    expect(resolveCartLine(line, { detail }).status).toBe('out_of_stock');
    expect(cart.add(detail, 1, 1)).toBe('unavailable');
    expect(resolveCartLine(line, { detail: { ...detail, slug: 'another' } }).status).toBe(
      'unverified',
    );
  });
});
