import {StoreLocale} from './storefront.models';
// Date-only Cairo estimate; do not infer missing dates or shift to a browser's local timezone.
export function deliveryEstimate(value:string|null|undefined,locale:StoreLocale):string|null {
 if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const date=new Date(value+'T12:00:00Z');
 if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return null;
 return new Intl.DateTimeFormat(locale==='ar'?'ar-EG':'en-EG',{dateStyle:'long',timeZone:'Africa/Cairo'}).format(date);
}
