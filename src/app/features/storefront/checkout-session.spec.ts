import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CheckoutSession, PENDING_KEY, TRACKING_KEY, RECOVERY_KEY } from './checkout-session';
import { STOREFRONT_API_BASE } from './storefront-api';
import { StorefrontCart, CART_STORAGE_KEY } from './storefront-cart';
import { product } from './cart-test-fixture';
import { GuestOrderRequest, QuoteResponse, TrackingResponse } from './storefront.models';
import {
  contactValid,
  orderBody,
  quoteValid,
  quoteFingerprint,
  normalPhone,
  paymobCheckoutUrl,
} from './checkout-policy';
const base = 'https://test.invalid/api/storefront/v1/checkout';
const token = 'a'.repeat(43);
const contact = {
  customerName: 'Test User',
  customerPhone: '٠١٠٠٠٠٠٠٠٠٠',
  customerEmail: '',
  shippingCity: 'Cairo',
  shippingAddress: 'Example street 123',
};
const quote: QuoteResponse = {
  country: 'EG',
  currency: 'EGP',
  minorUnitExponent: 2,
  taxInclusive: true,
  governorate: 'Cairo',
  lines: [
    {
      slug: 'fixture',
      productId: 1,
      quantity: 2,
      name: 'Fixture',
      size: null,
      color: null,
      unitPriceMinor: 100000,
      lineTotalMinor: 200000,
    },
  ],
  subtotalMinor: 200000,
  shippingMinor: 5000,
  totalMinor: 205000,
};
const request = {
  items: [{ slug: 'fixture', productId: 1, quantity: 2 }],
  governorate: 'Cairo',
  locale: 'en' as const,
};
const body: GuestOrderRequest = orderBody(quote, request, contact);
const response: TrackingResponse = {
  ...quote,
  orderNumber: 'KORA-0000001',
  status: 'confirmed',
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  createdAt: new Date().toISOString(),
  trackingExpiresAt: new Date(Date.now() + 90 * 86400000).toISOString(),
  reservationExpiresAt: null,
  shipmentStatus: null,
  courier: null,
  trackingNumber: null,
};
const tick = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
describe('checkout policy', () => {
  it('normalizes Egyptian numbers including Arabic and rejects invalid details', () => {
    expect(normalPhone('٠١٠٠٠٠٠٠٠٠٠')).toBe('01000000000');
    expect(normalPhone('+20 100 000 0000')).toBe('01000000000');
    expect(contactValid(contact)).toBe(true);
    expect(contactValid({ ...contact, customerPhone: '123' })).toBe(false);
    expect(contactValid({ ...contact, customerEmail: 'bad' })).toBe(false);
    expect(body.customerPhone).toBe('+201000000000');
    expect(body.paymentMethod).toBe('cod');
    expect(body).not.toHaveProperty('totalMinor');
  });
  it('requires email for prepaid and only accepts a test-mode Paymob hosted URL', () => {
    expect(contactValid(contact, 'prepaid')).toBe(false);
    const emailContact={...contact,customerEmail:'guest@example.invalid'};
    expect(contactValid(emailContact,'prepaid')).toBe(true);
    expect(orderBody(quote,request,emailContact,'prepaid').paymentMethod).toBe('prepaid');
    const url='https://accept.paymob.com/unifiedcheckout/?publicKey=egy_pk_test_fixture&clientSecret=fixture';
    expect(paymobCheckoutUrl(url)).toBe(url);
    expect(paymobCheckoutUrl(url.replace('accept.paymob.com','evil.invalid'))).toBeNull();
    expect(paymobCheckoutUrl(url.replace('pk_test_','pk_live_'))).toBeNull();
    expect(paymobCheckoutUrl(url+'&clientSecret=duplicate')).toBeNull();
  });
  it('requires exact SKU quantities and authoritative integer totals; detects price and shipping changes', () => {
    expect(quoteValid(quote, request)).toBe(true);
    expect(quoteValid({ ...quote, totalMinor: 0 }, request)).toBe(false);
    expect(quoteValid(quote, { ...request, items: [{ ...request.items[0], quantity: 3 }] })).toBe(
      false,
    );
    expect(quoteFingerprint(quote)).not.toBe(
      quoteFingerprint({ ...quote, shippingMinor: 6000, totalMinor: 206000 }),
    );
  });
});
describe('guest checkout session and recovery', () => {
  let http: HttpTestingController, cart: StorefrontCart, session: CheckoutSession;
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem(CART_STORAGE_KEY);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: STOREFRONT_API_BASE, useValue: 'https://test.invalid/api' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    cart = TestBed.inject(StorefrontCart);
    cart.add(product(), 1, 2);
  });
  afterEach(() => {
    http.verify();
    sessionStorage.clear();
    localStorage.removeItem(CART_STORAGE_KEY);
  });
  function start() {
    session = TestBed.inject(CheckoutSession);
    return session.submit(body, 'challenge');
  }
  async function auth() {
    const req = http.expectOne(base + '/session');
    expect(req.request.body).toEqual({ turnstileToken: 'challenge' });
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush({ checkoutToken: token, expiresAt: new Date(Date.now() + 1800000).toISOString() });
    await tick();
    const order = http.expectOne({ url: base + '/order', method: 'POST' });
    expect(order.request.headers.get('Authorization')).toBe('Bearer ' + token);
    expect(order.request.credentials).toBe('omit');
    expect(order.request.transferCache).toBe(false);
    expect(order.request.body).toEqual(body);
    return order;
  }
  it('blocks duplicate submissions, stores only token and expiry, consumes cart on confirmed response and tracks unpaid COD', async () => {
    const action = start();
    void session.submit(body, 'second');
    const order = await auth();
    expect(cart.count()).toBe(2);
    expect(JSON.parse(sessionStorage.getItem(PENDING_KEY)!)).toEqual({
      token,
      expiresAt: expect.any(String),
    });
    expect(JSON.stringify(sessionStorage)).not.toContain('Test User');
    order.flush(response);
    await action;
    expect(session.snapshot()?.paymentStatus).toBe('pending');
    expect(cart.count()).toBe(0);
    expect(sessionStorage.getItem(PENDING_KEY)).toBeNull();
    expect(sessionStorage.getItem(TRACKING_KEY)).toContain(token);
  });
  it('checks status after lost response and never creates another session; confirmed lookup clears cart', async () => {
    const action = start();
    const order = await auth();
    order.error(new ProgressEvent('error'));
    await tick();
    http.expectOne({ url: base + '/order', method: 'GET' }).flush(response);
    await action;
    expect(cart.count()).toBe(0);
    expect(session.uncertain()).toBe(false);
  });
  it('retries only identical request after checking same token, leaves cart intact until confirmed', async () => {
    const action = start();
    const order = await auth();
    order.error(new ProgressEvent('error'));
    await tick();
    http
      .expectOne({ url: base + '/order', method: 'GET' })
      .flush({}, { status: 404, statusText: 'Not found' });
    await action;
    expect(session.canRetry()).toBe(true);
    expect(cart.count()).toBe(2);
    const retry = session.retry();
    http
      .expectOne({ url: base + '/order', method: 'GET' })
      .flush({}, { status: 404, statusText: 'Not found' });
    await tick();
    const again = http.expectOne({ url: base + '/order', method: 'POST' });
    expect(again.request.body).toEqual(body);
    expect(again.request.headers.get('Authorization')).toBe('Bearer ' + token);
    again.flush(response);
    await retry;
    expect(cart.count()).toBe(0);
  });
  for (const status of [400, 409, 404]) {
    it('releases a definitively rejected session only after lookup: ' + status, async () => {
      const action = start();
      const order = await auth();
      order.flush({}, { status, statusText: 'Rejected' });
      await tick();
      http
        .expectOne({ url: base + '/order', method: 'GET' })
        .flush({}, { status: 404, statusText: 'Not found' });
      await action;
      expect(session.uncertain()).toBe(false);
      expect(cart.count()).toBe(2);
    });
  }
  it('handles verification failure and throttled session without an order', async () => {
    const action = start();
    http.expectOne(base + '/session').flush({}, { status: 429, statusText: 'Rate limited' });
    await action;
    expect(session.issue()).toBe('rate-limited');
    expect(session.uncertain()).toBe(false);
    expect(cart.count()).toBe(2);
  });
  it('restores a pending token but never reconstructs contact payload after reload', async () => {
    sessionStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ token, expiresAt: new Date(Date.now() + 1800000).toISOString() }),
    );
    session = TestBed.inject(CheckoutSession);
    const action = session.checkPending();
    http
      .expectOne({ url: base + '/order', method: 'GET' })
      .flush({}, { status: 404, statusText: 'Not found' });
    await action;
    expect(session.uncertain()).toBe(true);
    expect(session.canRetry()).toBe(false);
    await session.retry();
    http.expectNone({ method: 'POST', url: base + '/order' });
  });
  it('preserves the pending order when a POST is rate limited and waits before another attempt', async () => {
    const action = start();
    const order = await auth();
    order.flush({}, { status: 429, statusText: 'Rate limited' });
    await tick();
    http
      .expectOne({ url: base + '/order', method: 'GET' })
      .flush({}, { status: 404, statusText: 'Not found' });
    await action;
    expect(session.coolingDown()).toBe(true);
    expect(session.uncertain()).toBe(true);
    await session.retry();
    http.expectNone(() => true);
    expect(cart.count()).toBe(2);
  });
  it('clears only an expired pending credential after GET finds no order', async () => {
    sessionStorage.setItem(
      PENDING_KEY,
      JSON.stringify({ token, expiresAt: new Date(Date.now() - 1000).toISOString() }),
    );
    session = TestBed.inject(CheckoutSession);
    const action = session.checkPending();
    http
      .expectOne({ url: base + '/order', method: 'GET' })
      .flush({}, { status: 404, statusText: 'Not found' });
    await action;
    expect(session.uncertain()).toBe(false);
    expect(cart.count()).toBe(2);
  });
  it('does not send an order if verification fails', async () => {
    const action = start();
    http.expectOne(base + '/session').flush({}, { status: 503, statusText: 'Unavailable' });
    await action;
    expect(session.issue()).toBe('temporary');
    expect(session.uncertain()).toBe(false);
    expect(cart.count()).toBe(2);
  });
  it('uses the scoped tracking token, blocks duplicate payment clicks and requires refresh after uncertainty', async () => {
    sessionStorage.setItem(TRACKING_KEY,JSON.stringify({token,expiresAt:response.trackingExpiresAt}));
    session=TestBed.inject(CheckoutSession);
    const refresh=session.refreshTracking();
    http.expectOne({url:base+'/order',method:'GET'}).flush({...response,paymentMethod:'prepaid',status:'awaiting_payment',paymentStartAvailable:true});
    await refresh;
    const pay=session.startPayment();
    void session.startPayment();
    const req=http.expectOne({url:base+'/payment',method:'POST'});
    expect(req.request.headers.get('Authorization')).toBe('Bearer '+token);
    expect(req.request.body).toEqual({});
    req.flush({checkoutUrl:'https://evil.invalid'});
    await pay;
    expect(session.snapshot()?.paymentStartAvailable).toBe(false);
    expect(JSON.stringify(sessionStorage)).not.toContain('evil.invalid');
    await session.startPayment();
    http.expectNone(base+'/payment');
  });
  it('recovers a read-only emailed order in a new tab without consuming the cart or allowing payment', async () => {
    sessionStorage.setItem(RECOVERY_KEY,JSON.stringify({token,expiresAt:new Date(Date.now()+900000).toISOString(),readOnly:true}));
    session=TestBed.inject(CheckoutSession);
    const action=session.refreshTracking();
    const get=http.expectOne({url:base+'/order',method:'GET'});
    expect(get.request.headers.get('Authorization')).toBe('Bearer '+token);
    get.flush({...response,paymentMethod:'prepaid',status:'awaiting_payment',paymentStartAvailable:true});
    await action;
    expect(session.snapshot()?.paymentStartAvailable).toBe(false);
    expect(sessionStorage.getItem(RECOVERY_KEY)).toBeNull();
    expect(JSON.parse(sessionStorage.getItem(TRACKING_KEY)!).readOnly).toBe(true);
    expect(cart.count()).toBe(2);
    await session.startPayment();
    http.expectNone(base+'/payment');
  });
  it('does not replace an unresolved checkout when an email link is opened',async()=>{
    sessionStorage.setItem(PENDING_KEY,JSON.stringify({token,expiresAt:new Date(Date.now()+1800000).toISOString()}));
    sessionStorage.setItem(RECOVERY_KEY,JSON.stringify({token:'b'.repeat(43),expiresAt:new Date(Date.now()+900000).toISOString(),readOnly:true}));
    session=TestBed.inject(CheckoutSession);
    const action=session.refreshTracking();
    const get=http.expectOne({url:base+'/order',method:'GET'});
    expect(get.request.headers.get('Authorization')).toBe('Bearer '+token);
    get.flush({}, {status:404,statusText:'Not found'});
    await action;
    expect(session.uncertain()).toBe(true);
    expect(sessionStorage.getItem(RECOVERY_KEY)).toContain('b'.repeat(43));
  });
  it('restores tracking in the same tab without mutating cart or sending PII', async () => {
    sessionStorage.setItem(
      TRACKING_KEY,
      JSON.stringify({ token, expiresAt: response.trackingExpiresAt }),
    );
    session = TestBed.inject(CheckoutSession);
    const action = session.refreshTracking();
    const get = http.expectOne({ url: base + '/order', method: 'GET' });
    expect(get.request.headers.get('Authorization')).toBe('Bearer ' + token);
    get.flush(response);
    await action;
    expect(session.snapshot()?.orderNumber).toBe(response.orderNumber);
    expect(cart.count()).toBe(2);
  });
});
