import { vi } from 'vitest';
import { DOCUMENT } from '@angular/common';
import { Router } from '@angular/router';
import { EMPTY } from 'rxjs';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AnalyticsService, ANALYTICS_ID, commerceItem, catalogItem, ecommerceValue, safePagePath } from './analytics.service';

describe('KORA analytics', () => {
  it('strips hashes, queries and unknown paths', () => {
    expect(safePagePath('/ar/shop/derby/variant/123?email=private#token')).toBe('/ar/shop/derby/variant/123');
    expect(safePagePath('/order?token=private')).toBe('/order');
    expect(safePagePath('/ar/')).toBe('/ar');
    expect(safePagePath('/some/private/value')).toBe('/not-found');
  });
  it('converts EGP minor units and multiplies quantities', () => {
    expect(ecommerceValue([commerceItem(7, 'Derby', 319900, 2), commerceItem(8, 'Drill', 149950)])).toBe(7897.5);
  });
  it('does not load or transmit before consent or on denial', () => {
    const append = vi.fn();
    const doc = { defaultView: { location: { protocol: 'https:', hostname: 'korafc.com', pathname: '/' }, localStorage: { getItem: () => null, setItem: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn() }, documentElement: { lang: 'en' }, head: { appendChild: append }, createElement: () => ({}) };
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: doc }, { provide: PLATFORM_ID, useValue: 'browser' }, { provide: ANALYTICS_ID, useValue: 'G-TEST1234' }] });
    const service = TestBed.inject(AnalyticsService);
    service.initialize();
    service.ecommerce('add_to_cart', [commerceItem(7, 'Derby', 100)]);
    service.comparisonOpened(['derby','drill']);
    service.comparisonItem('derby','add');
    service.checkoutIssue('quote','network');
    expect(append).not.toHaveBeenCalled();
    service.choose('denied');
    expect(append).not.toHaveBeenCalled();
    expect(service.active()).toBe(false);
  });
  it('loads one tag after grant and counts a confirmed order only once', () => {
    const append = vi.fn();
    const doc = { cookie: '', referrer: '', defaultView: { location: { protocol: 'https:', hostname: 'korafc.com', pathname: '/checkout' }, localStorage: { getItem: () => null, setItem: vi.fn() }, addEventListener: vi.fn(), removeEventListener: vi.fn(), dataLayer: [] as unknown[] }, documentElement: { lang: 'en' }, head: { appendChild: append }, createElement: () => ({}) };
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: doc }, { provide: PLATFORM_ID, useValue: 'browser' }, { provide: ANALYTICS_ID, useValue: 'G-TEST1234' }, {provide:Router,useValue:{url:'/checkout',events:EMPTY}}] });
    const service = TestBed.inject(AnalyticsService);
    service.initialize();
    service.choose('granted');
    expect(append).toHaveBeenCalledTimes(1);
    const order = { orderNumber: 'KORA-1', status: 'confirmed', paymentMethod: 'cod', paymentStatus: 'pending', subtotalMinor: 319900, shippingMinor: 5000, lines: [{ productId: 7, name: 'Derby', unitPriceMinor: 319900, quantity: 1 }] };
    service.purchase({ ...order, status: 'awaiting_payment' });
    service.purchase({...order,lines:[{...order.lines[0],slug:'derby'}]});
    service.purchase(order);
    service.ecommerce('view_item_list',[catalogItem('derby','football',0)],{item_list_id:'shop_football'});
    service.ecommerce('select_item',[catalogItem('derby','football',0)],{item_list_id:'shop_football'});
    for (const event of ['view_item','add_to_cart','remove_from_cart','view_cart','begin_checkout','add_shipping_info','add_payment_info'] as const) {
      service.ecommerce(event,[commerceItem(7,'Derby',319900,1,'football','derby')]);
    }
    service.comparisonItem('derby','add');
    service.comparisonItem('invalid?email=private','add');
    service.comparisonOpened(['derby','drill']);
    service.comparisonOpened(['derby','derby']);
    service.checkoutIssue('quote','quote_changed');
    const events = () => doc.defaultView.dataLayer.map(v => Array.from(v as ArrayLike<unknown>)).filter(args => args[0] === 'event');
    expect(events().filter(args => args[1] === 'purchase')).toHaveLength(1);
    expect(events().find(args => args[1] === 'purchase')?.[2]).toMatchObject({ transaction_id: 'KORA-1', currency: 'EGP', value: 3199, shipping: 50 });
    const payload = (name:string) => events().find(args => args[1] === name)?.[2];
    expect(payload('purchase')).toMatchObject({items:[{item_id:'derby',item_variant:'7',price:3199}],site_language:'en'});
    expect(payload('view_item_list')).toMatchObject({items:[{item_id:'derby',item_category:'football',index:0}],item_list_id:'shop_football'});
    expect(payload('view_item_list')).not.toHaveProperty('value');
    expect(payload('add_shipping_info')).toMatchObject({items:[{item_id:'derby',item_variant:'7'}],value:3199});
    expect(events().filter(args=>args[1]==='compare_item')).toHaveLength(3);
    expect(events().filter(args=>args[1]==='compare_item').map(args=>args[2])).toContainEqual(expect.objectContaining({product_model:'drill',comparison_action:'open'}));
    expect(events().filter(args=>args[1]==='compare_products')).toHaveLength(1);
    expect(payload('compare_products')).toMatchObject({comparison_count:2});
    expect(payload('checkout_issue')).toMatchObject({checkout_stage:'quote',error_code:'quote_changed'});
    doc.documentElement.lang = 'ar';
    service.comparisonItem('derby','remove');
    expect(events().filter(args=>args[1]==='compare_item').at(-1)?.[2]).toMatchObject({site_language:'ar'});
    service.choose('denied');
    service.comparisonOpened(['derby','drill']);
    expect(events().filter(args=>args[1]==='compare_products')).toHaveLength(1);
    service.lead('generate_lead');
    expect(events().filter(args => args[1] === 'generate_lead')).toHaveLength(0);
  });
  it('does not access browser APIs on the server', () => {
    TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: {} }, { provide: PLATFORM_ID, useValue: 'server' }, { provide: ANALYTICS_ID, useValue: 'G-TEST1234' }] });
    const service = TestBed.inject(AnalyticsService);
    service.initialize();
    expect(service.available()).toBe(false);
    expect(service.active()).toBe(false);
  });
});
