import { StoreError } from './storefront-api';

export function errorMessage(error: StoreError, product = false): [string, string] {
  switch (error) {
    case 'unavailable':
      return product
        ? ['This product is no longer available.', 'هذا المنتج غير متاح حالياً.']
        : ['The online store is currently unavailable.', 'المتجر الإلكتروني غير متاح حالياً.'];
    case 'rate-limited':
      return [
        'Too many requests. Please wait a moment before trying again.',
        'طلبات كثيرة. يرجى الانتظار قليلاً قبل المحاولة مرة أخرى.',
      ];
    case 'network':
      return [
        'Could not connect to the store. Check your connection and try again.',
        'تعذر الاتصال بالمتجر. تحقق من اتصالك وحاول مرة أخرى.',
      ];
    case 'invalid':
      return [
        'This request is not valid. Please return to the shop and try again.',
        'هذا الطلب غير صالح. يرجى العودة إلى المتجر والمحاولة مرة أخرى.',
      ];
    default:
      return [
        'Something went wrong. Please try again later.',
        'حدث خطأ. يرجى المحاولة مرة أخرى لاحقاً.',
      ];
  }
}
