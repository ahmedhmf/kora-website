import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { StorefrontShell } from './storefront-shell';

import { StorefrontLanguage } from './storefront-language';
import { StoreLocale } from './storefront.models';

function catalogLanguage(locale: StoreLocale) {
  return () => { inject(StorefrontLanguage).set(locale); return locale; };
}
function catalogRoutes(prefix: string, locale: StoreLocale): Routes {
  const data = { storefrontPublic: true };
  const resolve = { storefrontLocale: catalogLanguage(locale) };
  return [
    { path: prefix, pathMatch: 'full', data, resolve, loadComponent: () => import('./shop-page').then(m => m.ShopPage) },
    { path: prefix + '/:slug/variant/:variantId', data, resolve, loadComponent: () => import('./product-page').then(m => m.ProductPage) },
    { path: prefix + '/:slug', data, resolve, loadComponent: () => import('./product-page').then(m => m.ProductPage) },
  ];
}
export const storefrontRoutes: Routes = [
  {
    path: '',
    component: StorefrontShell,
    data: {premiumTransaction: true},
    children: [
      {path:'cart-preview', data:{premiumTransaction:true}, loadComponent:()=>import('./cart-page').then(m=>m.CartPage)},
      {path:'checkout-preview', data:{premiumTransaction:true}, loadComponent:()=>import('./checkout-page').then(m=>m.CheckoutPage)},
    ],
  },
  {
    path: '',
    component: StorefrontShell,
    children: [
      ...catalogRoutes('shop', 'en'),
      {path:'support',loadComponent:()=>import('./support-page').then(m=>m.SupportPage)},
      {path:'account',loadComponent:()=>import('./account-page').then(m=>m.AccountPage)},
      ...catalogRoutes('ar/shop', 'ar'),
      {
        path: 'cart',
        loadComponent: () => import('./cart-page').then((m) => m.CartPage),
      },
      {
        path: 'checkout',
        loadComponent: () => import('./checkout-page').then((m) => m.CheckoutPage),
      },
      {
        path: 'recover-cart',
        loadComponent: () => import('./cart-recovery-page').then(m=>m.CartRecoveryPage),
      },
      {
        path: 'order',
        loadComponent: () => import('./order-page').then((m) => m.OrderPage),
      },
    ],
  },
];
