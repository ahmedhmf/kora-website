import "@angular/compiler";
import { describe,expect,it } from 'vitest';
import { normalizeReferral } from './referral-code';
import { orderBody,quoteValid,quoteFingerprint } from './checkout-policy';
import { QuoteRequest,QuoteResponse } from './storefront.models';

describe('Referral checkout policy',()=>{
 const request:QuoteRequest={items:[{slug:'derby',productId:1,quantity:1}],governorate:'Cairo',locale:'en',affiliateCode:'DERBY-10'};
 const quote:QuoteResponse={country:'EG',currency:'EGP',minorUnitExponent:2,taxInclusive:true,governorate:'Cairo',affiliateCode:'DERBY-10',
 lines:[{...request.items[0],name:'Derby',size:null,color:null,unitPriceMinor:100000,lineTotalMinor:100000}],subtotalMinor:100000,discountMinor:10000,shippingMinor:5000,totalMinor:95000};
 it('normalizes and validates a referral link code',()=>{
   expect(normalizeReferral(' derby-10 ')).toBe('DERBY-10');
   expect(normalizeReferral('bad<script>')).toBeNull();
 });
 it('requires server discount and matching code',()=>{
   expect(quoteValid(quote,request)).toBe(true);
   expect(quoteValid({...quote,discountMinor:undefined},request)).toBe(false);
   expect(quoteValid({...quote,affiliateCode:'OTHER'},request)).toBe(false);
   expect(quoteValid({...quote,totalMinor:105000},request)).toBe(false);
   expect(quoteFingerprint(quote)).not.toBe(quoteFingerprint({...quote,discountMinor:0,totalMinor:105000}));
 });
 it('sends expected discount rather than a client rate',()=>{
   const body=orderBody(quote,request,{customerName:'Fixture',customerPhone:'01012345678',customerEmail:'',shippingCity:'Cairo',shippingAddress:'Example address'});
   expect(body).toMatchObject({affiliateCode:'DERBY-10',expectedDiscountMinor:10000,expectedShippingMinor:5000});
   expect(body).not.toHaveProperty('discountBps');
 });
});
