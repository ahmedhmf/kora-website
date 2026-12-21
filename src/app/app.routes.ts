import { Routes } from '@angular/router';
import { AR_HOME_SEO, HOME_SEO, LEGAL_SEO, NOT_FOUND_SEO, PRIVACY_SEO } from './core/seo/seo.config';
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
  {
    path: '',
    loadChildren: () =>
      import('./features/storefront/storefront.routes').then((m) => m.storefrontRoutes),
  },
  { path: '**', component: NotFoundPageComponent, title: NOT_FOUND_SEO.title, data: { seo: NOT_FOUND_SEO } },
];
