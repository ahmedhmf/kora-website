import { Routes } from '@angular/router';
import { LandingPageComponent } from './features/landing/landing-page/landing-page.component';
import { InformationPageComponent } from './features/information/information-page.component';
import { LegalPageComponent } from './features/legal/legal-page.component';
import { NotFoundPageComponent } from './features/not-found/not-found-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingPageComponent, title: 'KORA® | Performance Footballs & Handballs', data: { canonicalPath: '/' } },
  { path: 'about', component: InformationPageComponent, data: { page: 'about', canonicalPath: '/about' } },
  { path: 'footballs', component: InformationPageComponent, data: { page: 'footballs', canonicalPath: '/footballs' } },
  { path: 'handballs', component: InformationPageComponent, data: { page: 'handballs', canonicalPath: '/handballs' } },
  { path: 'technology', component: InformationPageComponent, data: { page: 'technology', canonicalPath: '/technology' } },
  { path: 'privacy-policy', component: LegalPageComponent, data: { page: 'privacy', canonicalPath: '/privacy-policy' } },
  { path: 'legal-information', component: LegalPageComponent, data: { page: 'legal', canonicalPath: '/legal-information' } },
  {
    path: '',
    loadChildren: () =>
      import('./features/storefront/storefront.routes').then((m) => m.storefrontRoutes),
  },
  { path: '**', component: NotFoundPageComponent, title: 'Page not found | KORA®' },
];
