import {orderBody,quoteValid,quoteFingerprint} from './checkout-policy';
import {QuoteRequest,QuoteResponse} from './storefront.models';
describe('Promotion checkout policy',()=>{
 const request:QuoteRequest={items:[{slug:'derby',productId:1,quantity:1}],governorate:'Cairo',locale:'ar',promotionMode:true,promotionCode:'KORA10'};
 const quote:QuoteResponse={country:'EG',currency:'EGP',minorUnitExponent:2,taxInclusive:true,governorate:'Cairo',affiliateCode:null,promotion:{key:'1:2',code:'KORA10',shippingDiscountMinor:0},lines:[{...request.items[0],name:'Derby',size:null,color:null,unitPriceMinor:100000,lineTotalMinor:100000}],subtotalMinor:100000,discountMinor:10000,shippingMinor:5000,totalMinor:95000};
 it('accepts server values only and includes reviewed identity and amounts in order payload',()=>{
  expect(quoteValid(quote,request)).toBe(true);
  expect(quoteValid({...quote,promotion:{...quote.promotion!,code:'WRONG'}},request)).toBe(false);
  expect(quoteValid({...quote,totalMinor:105000},request)).toBe(false);
  const body=orderBody(quote,request,{customerName:'Fixture',customerPhone:'01012345678',customerEmail:'',shippingCity:'Cairo',shippingAddress:'Example address'});
  expect(body).toMatchObject({promotionMode:true,promotionCode:'KORA10',expectedPromotionKey:'1:2',expectedDiscountMinor:10000,expectedShippingMinor:5000});
  expect(body).not.toHaveProperty('affiliateCode');
  expect(quoteFingerprint(quote)).not.toBe(quoteFingerprint({...quote,promotion:{...quote.promotion!,key:'1:3'}}));
 });
 it('accepts a reviewed automatic bundle and rejects inconsistent identity or a coupon combination',()=>{
 const r={...request,promotionCode:undefined};
 const q={...quote,promotion:{key:'b:2:1:1',code:null,shippingDiscountMinor:0,bundle:{id:2,nameEn:'Set',nameAr:'مجموعة',sets:1,discountMinor:10000}}};
 expect(quoteValid(q,r)).toBe(true);
 expect(quoteValid(q,request)).toBe(false);
 expect(quoteValid({...q,promotion:{...q.promotion,key:'b:2:1:2'}},r)).toBe(false);
 expect(quoteValid({...q,promotion:{...q.promotion,bundle:{...q.promotion.bundle,discountMinor:1}}},r)).toBe(false);
 expect(orderBody(q,r,{customerName:'Fixture',customerPhone:'01012345678',customerEmail:'',shippingCity:'Cairo',shippingAddress:'Example address'})).toMatchObject({expectedPromotionKey:'b:2:1:1',expectedDiscountMinor:10000});
 });
 it('supports automatic and free shipping offers without fabricating a merchandise discount',()=>{
  const q={...quote,promotion:{key:'2:1',code:null,shippingDiscountMinor:5000},discountMinor:0,shippingMinor:0,totalMinor:100000};
  expect(quoteValid(q,{...request,promotionCode:undefined})).toBe(true);
  expect(quoteValid(q,{...request,promotionMode:undefined,promotionCode:undefined})).toBe(false);
 });
});
