import { inject } from '@angular/core';
import { StorefrontLanguage } from './features/storefront/storefront-language';
import { Routes } from '@angular/router';
import { AR_HOME_SEO, HOME_SEO, LEGAL_SEO, NOT_FOUND_SEO, PRIVACY_SEO, RETURN_SEO, AR_RETURN_SEO, SHIPPING_SEO, AR_SHIPPING_SEO } from './core/seo/seo.config';
import { resolveLandingLanguage } from './core/i18n/landing-i18n';
import { LandingPageComponent } from './features/landing/landing-page/landing-page.component';
import { NotFoundPageComponent } from './features/not-found/not-found-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingPageComponent, title: HOME_SEO.title, data: { canonicalPath: '/', seo: HOME_SEO, language: 'en' }, resolve: { landingLanguage: resolveLandingLanguage } },
  { path: 'ar', pathMatch: 'full', component: LandingPageComponent, title: AR_HOME_SEO.title, data: { canonicalPath: '/ar', seo: AR_HOME_SEO, language: 'ar' }, resolve: { landingLanguage: resolveLandingLanguage } },
  { path: 'about', pathMatch: 'full', redirectTo: '/#identity' },
  { path: 'footballs', pathMatch: 'full', redirectTo: '/#footballs' },
  { path: 'handballs', pathMatch: 'full', redirectTo: '/#handball-balls' },
  { path: 'technology', pathMatch: 'full', redirectTo: '/#dna' },
  { path: 'privacy-policy', loadComponent: () => import('./features/legal/legal-page.component').then((m) => m.LegalPageComponent), title: PRIVACY_SEO.title, data: { page: 'privacy', canonicalPath: '/privacy-policy', seo: PRIVACY_SEO } },
  { path: 'legal-information', loadComponent: () => import('./features/legal/legal-page.component').then((m) => m.LegalPageComponent), title: LEGAL_SEO.title, data: { page: 'legal', canonicalPath: '/legal-information', seo: LEGAL_SEO } },
  { path: 'return-policy', loadComponent: () => import('./features/legal/shop-policy-page.component').then(m => m.ShopPolicyPageComponent), title: RETURN_SEO.title, data: { policy: 'return', language: 'en', canonicalPath: '/return-policy', seo: RETURN_SEO } },
  { path: 'ar/return-policy', loadComponent: () => import('./features/legal/shop-policy-page.component').then(m => m.ShopPolicyPageComponent), title: AR_RETURN_SEO.title, data: { policy: 'return', language: 'ar', canonicalPath: '/ar/return-policy', seo: AR_RETURN_SEO } },
  { path: 'shipping-policy', loadComponent: () => import('./features/legal/shop-policy-page.component').then(m => m.ShopPolicyPageComponent), title: SHIPPING_SEO.title, data: { policy: 'shipping', language: 'en', seo: SHIPPING_SEO } },
  { path: 'ar/shipping-policy', loadComponent: () => import('./features/legal/shop-policy-page.component').then(m => m.ShopPolicyPageComponent), title: AR_SHIPPING_SEO.title, data: { policy: 'shipping', language: 'ar', seo: AR_SHIPPING_SEO } },
  // Unlinked, non-indexable arena preview. Classic shop routes stay unchanged.
  { path: 'shop-preview', pathMatch: 'full', loadComponent: () => import('./features/storefront-preview/arena-page').then(m => m.ArenaPage), title: 'KORA Arena | Preview', data: { language: 'en', seo: { title: 'KORA Arena | Preview', description: 'Preview of the new KORA storefront.', language: 'en', indexable: false } } },
  { path: 'ar/shop-preview', pathMatch: 'full', loadComponent: () => import('./features/storefront-preview/arena-page').then(m => m.ArenaPage), title: 'كورا أرينا | معاينة', data: { language: 'ar', seo: { title: 'كورا أرينا | معاينة', description: 'معاينة متجر كورا الجديد.', language: 'ar', indexable: false } } },
  { path: 'shop-preview/:slug', loadComponent: () => import('./features/storefront-preview/premium-product-page').then(m => m.PremiumProductPage), title: 'KORA | Product preview', data: { language: 'en', premiumPreview: true, seo: { title: 'KORA | Product preview', description: '', language: 'en', indexable: false } }, resolve: { storefrontLocale: () => { inject(StorefrontLanguage).set('en'); return 'en'; } } },
  { path: 'ar/shop-preview/:slug', loadComponent: () => import('./features/storefront-preview/premium-product-page').then(m => m.PremiumProductPage), title: 'كورا | معاينة المنتج', data: { language: 'ar', premiumPreview: true, seo: { title: 'كورا | معاينة المنتج', description: '', language: 'ar', indexable: false } }, resolve: { storefrontLocale: () => { inject(StorefrontLanguage).set('ar'); return 'ar'; } } },
  {
    path: '',
    loadChildren: () =>
      import('./features/storefront/storefront.routes').then((m) => m.storefrontRoutes),
  },
  { path: '**', component: NotFoundPageComponent, title: NOT_FOUND_SEO.title, data: { seo: NOT_FOUND_SEO } },
];
