import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

import { PageSeo, SITE_ORIGIN } from './seo.config';
import { SeoService } from './seo.service';

@Injectable({ providedIn: 'root' })
export class CanonicalUrlService {
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.update());

    // Also cover initial navigation that finished before service creation.
    if (this.router.navigated) this.update();
  }

  private update(): void {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    // Public catalog components own their metadata after data resolution;
    // do not clear a synchronously rendered product's canonical on NavigationEnd.
    if (route.data['storefrontPublic']) return;
    const path = route.data['canonicalPath'] as string | undefined;
    const seo = route.data['seo'] as PageSeo | undefined;
    if (seo) this.seo.apply(seo, path);
    else this.seo.clearPageDetails();
    const links = Array.from(this.document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));

    // Only the released public routes opt in. Never inherit a brand-page
    // canonical on an unreleased shop, checkout or not-found route.
    if (!path) {
      links.forEach((link) => link.remove());
      return;
    }
    const canonical = links.shift() ?? this.document.createElement('link');
    canonical.setAttribute('rel', 'canonical');
    canonical.setAttribute('href', SITE_ORIGIN + path);
    if (!canonical.parentNode) this.document.head.appendChild(canonical);
    links.forEach((link) => link.remove());
  }
}
