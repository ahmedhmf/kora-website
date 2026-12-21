import { Routes } from '@angular/router';
import { LandingPageComponent } from './features/landing/landing-page/landing-page.component';
import { LegalPageComponent } from './features/legal/legal-page.component';
import { NotFoundPageComponent } from './features/not-found/not-found-page.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingPageComponent, title: 'KORA® | Performance Footballs & Handballs', data: { canonicalPath: '/' } },
  { path: 'about', pathMatch: 'full', redirectTo: '/#identity' },
  { path: 'footballs', pathMatch: 'full', redirectTo: '/#footballs' },
  { path: 'handballs', pathMatch: 'full', redirectTo: '/#handball-balls' },
  { path: 'technology', pathMatch: 'full', redirectTo: '/#dna' },
  { path: 'privacy-policy', component: LegalPageComponent, data: { page: 'privacy', canonicalPath: '/privacy-policy' } },
  { path: 'legal-information', component: LegalPageComponent, data: { page: 'legal', canonicalPath: '/legal-information' } },
  {
    path: '',
    loadChildren: () =>
      import('./features/storefront/storefront.routes').then((m) => m.storefrontRoutes),
  },
  { path: '**', component: NotFoundPageComponent, title: 'Page not found | KORA®' },
];
