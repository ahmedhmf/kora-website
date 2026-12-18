import { Routes } from '@angular/router';
import { StorefrontShell } from './storefront-shell';

export const storefrontRoutes: Routes = [
  {
    path: '',
    component: StorefrontShell,
    children: [
      {
        path: 'shop',
        pathMatch: 'full',
        loadComponent: () => import('./shop-page').then((m) => m.ShopPage),
      },
      {
        path: 'shop/:slug',
        loadComponent: () => import('./product-page').then((m) => m.ProductPage),
      },
      {
        path: 'cart',
        loadComponent: () => import('./cart-page').then((m) => m.CartPage),
      },
      {
        path: 'checkout',
        loadComponent: () => import('./checkout-page').then((m) => m.CheckoutPage),
      },
      {
        path: 'order',
        loadComponent: () => import('./order-page').then((m) => m.OrderPage),
      },
    ],
  },
];
