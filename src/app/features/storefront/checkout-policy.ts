import { CartLine, QuoteResponse, QuoteRequest, GuestOrderRequest, PaymentMethod } from './storefront.models';

export const checkoutKey = (items: CartLine[]) =>
  JSON.stringify(
    [...items]
      .sort((a, b) => a.productId - b.productId)
      .map(({ slug, productId, quantity }) => [slug, productId, quantity]),
  );
export function normalPhone(value: string): string {
  const digits = value
    .replace(/[٠-٩۰-۹]/g, (c) => String(c.charCodeAt(0) % 16))
    .replace(/[ ()-]/g, '');
  return digits.startsWith('+20')
    ? '0' + digits.slice(3)
    : digits.startsWith('0020')
      ? '0' + digits.slice(4)
      : digits;
}
export interface Contact {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingCity: string;
  shippingAddress: string;
}
const textOk = (s: string, min: number, max: number) =>
  s.trim().length >= min && s.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(s);
export function contactValid(c: Contact, method: PaymentMethod = 'cod'): boolean {
  return (
    textOk(c.customerName, 2, 160) &&
    textOk(c.customerPhone, 1, 40) &&
    /^01[0-9]{9}$/.test(normalPhone(c.customerPhone)) &&
    ((method === 'cod' && !c.customerEmail.trim()) ||
      (textOk(c.customerEmail, 1, 254) &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.customerEmail.trim()))) &&
    textOk(c.shippingCity, 2, 100) &&
    textOk(c.shippingAddress.replace(/[\r\n]+/g, ' '), 8, 500)
  );
}
const amount = (n: unknown): n is number =>
  typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 2147483647;
export function quoteValid(q: QuoteResponse, request: QuoteRequest): boolean {
  return (
    !!q &&
    q.country === 'EG' &&
    q.currency === 'EGP' &&
    q.minorUnitExponent === 2 &&
    q.taxInclusive === true &&
    q.governorate === request.governorate &&
    Array.isArray(q.lines) &&
    checkoutKey(q.lines) === checkoutKey(request.items) &&
    q.lines.every(
      (l) =>
        amount(l.unitPriceMinor) &&
        l.unitPriceMinor > 0 &&
        amount(l.lineTotalMinor) &&
        l.lineTotalMinor === l.unitPriceMinor * l.quantity,
    ) &&
    amount(q.subtotalMinor) &&
    amount(q.shippingMinor) &&
    amount(q.totalMinor) &&
    q.subtotalMinor === q.lines.reduce((sum, l) => sum + l.lineTotalMinor, 0) &&
    amount(q.discountMinor ?? 0) && (q.discountMinor ?? 0) < q.subtotalMinor &&
    (q.affiliateCode ?? null) === (request.affiliateCode ?? null) &&
    (request.promotionMode
      ? (!request.affiliateCode && (q.promotion === null
        ? !request.promotionCode && (q.discountMinor??0)===0
        : !!q.promotion && (q.promotion.bundle ? /^b:\d{1,10}:\d{1,10}:\d{1,2}$/.test(q.promotion.key) && q.promotion.key.split(':')[1]===String(q.promotion.bundle.id) && q.promotion.key.split(':')[3]===String(q.promotion.bundle.sets) && Number.isInteger(q.promotion.bundle.sets) && q.promotion.bundle.sets>0 && q.promotion.bundle.sets<=20 && typeof q.promotion.bundle.nameEn==='string' && typeof q.promotion.bundle.nameAr==='string' && q.promotion.bundle.discountMinor===q.discountMinor && q.promotion.shippingDiscountMinor===0 && !request.promotionCode : /^\d{1,10}:\d{1,10}$/.test(q.promotion.key)) &&
          q.promotion.code===(request.promotionCode??null) && amount(q.promotion.shippingDiscountMinor) &&
          ((q.discountMinor??0)>0 || q.promotion.shippingDiscountMinor>0)))
      : !q.promotion && (!request.affiliateCode ? (q.discountMinor ?? 0) === 0 : q.discountMinor !== undefined)) &&
    q.totalMinor === q.subtotalMinor - (q.discountMinor ?? 0) + q.shippingMinor
  );
}
export function quoteFingerprint(q: QuoteResponse): string {
  return JSON.stringify([
    q.governorate,
    q.shippingMinor,
    q.affiliateCode ?? null,
    q.promotion ?? null,
    q.discountMinor ?? 0,
    q.totalMinor,
    [...q.lines]
      .sort((a, b) => a.productId - b.productId)
      .map((l) => [l.productId, l.slug, l.quantity, l.unitPriceMinor]),
  ]);
}
export function orderBody(q: QuoteResponse, request: QuoteRequest, c: Contact, method: PaymentMethod = 'cod'): GuestOrderRequest {
  return {
    items: q.lines.map(({ slug, productId, quantity, unitPriceMinor }) => ({
      slug,
      productId,
      quantity,
      expectedUnitPriceMinor: unitPriceMinor,
    })),
    governorate: q.governorate,
    locale: request.locale,
    paymentMethod: method,
    expectedShippingMinor: q.shippingMinor,
    ...(request.affiliateCode ? {affiliateCode: request.affiliateCode, expectedDiscountMinor:q.discountMinor ?? 0} :
    request.promotionMode ? {promotionMode:true as const,...(request.promotionCode?{promotionCode:request.promotionCode}:{}),expectedPromotionKey:q.promotion?.key??null,expectedDiscountMinor:q.discountMinor??0} : {}),
    customerName: c.customerName.trim(),
    customerPhone: '+20' + normalPhone(c.customerPhone).slice(1),
    ...(c.customerEmail.trim() ? { customerEmail: c.customerEmail.trim() } : {}),
    shippingCity: c.shippingCity.trim(),
    shippingAddress: c.shippingAddress.replace(/[\r\n]+/g, ' ').trim(),
  };
}

// The backend supplies the URL. Reject arbitrary redirects and never persist the client secret.
export function paymobCheckoutUrl(value: unknown): string | null {
  if(typeof value !== 'string' || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if(url.origin !== 'https://accept.paymob.com' || url.pathname !== '/unifiedcheckout/' ||
      url.username || url.password || url.hash ||
      url.searchParams.getAll('publicKey').length !== 1 || url.searchParams.getAll('clientSecret').length !== 1 ||
      !/^(egy_)?pk_test_/.test(url.searchParams.get('publicKey') ?? '') ||
      !url.searchParams.get('clientSecret') || [...url.searchParams.keys()].some(k=>!['publicKey','clientSecret'].includes(k))) return null;
    return url.toString();
  } catch {return null;}
}
