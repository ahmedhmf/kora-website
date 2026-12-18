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
        loadComponent: () => import('./pending-page').then((m) => m.PendingPage),
        data: { page: 'cart' },
      },
      {
        path: 'checkout',
        loadComponent: () => import('./pending-page').then((m) => m.PendingPage),
        data: { page: 'checkout' },
      },
      {
        path: 'order',
        loadComponent: () => import('./pending-page').then((m) => m.PendingPage),
        data: { page: 'order' },
      },
    ],
  },
];
