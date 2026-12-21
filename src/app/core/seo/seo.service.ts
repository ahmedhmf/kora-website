import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { PageSeo, SITE_ORIGIN } from './seo.config';

@Injectable({ providedIn: 'root' })
export class SeoService {
  private readonly document = inject(DOCUMENT);
  private readonly meta = inject(Meta);
  private readonly title = inject(Title);

  // Shared by prerendered pages and the client-rendered storefront.
  apply(seo: PageSeo, canonicalPath?: string): void {
    this.title.setTitle(seo.title);
    this.setTag('name', 'description', seo.description);
    this.setTag('name', 'robots', seo.indexable === false ? 'noindex, follow' : 'index, follow, max-image-preview:large');
    this.setTag('property', 'og:title', seo.title);
    this.setTag('property', 'og:description', seo.description);
    this.setTag('property', 'og:type', 'website');
    this.setTag('property', 'og:site_name', 'KORA');
    this.setTag('name', 'twitter:title', seo.title);
    this.setTag('name', 'twitter:description', seo.description);
    this.setTag('name', 'twitter:card', seo.image ? 'summary_large_image' : 'summary');
    this.clearPageDetails();
    this.setCanonical(canonicalPath);

    if (seo.language) {
      this.document.documentElement.setAttribute('lang', seo.language);
      this.document.documentElement.setAttribute('dir', seo.language === 'ar' ? 'rtl' : 'ltr');
      this.setTag('property', 'og:locale', seo.language === 'ar' ? 'ar_EG' : 'en_US');
    }
    for (const [language, path] of Object.entries(seo.alternates ?? {})) {
      const link = this.document.createElement('link');
      link.setAttribute('rel', 'alternate');
      link.setAttribute('hreflang', language);
      link.setAttribute('href', SITE_ORIGIN + path);
      this.document.head.appendChild(link);
    }
    if (canonicalPath) this.setTag('property', 'og:url', SITE_ORIGIN + canonicalPath);
    if (seo.image) {
      const url = seo.image.absoluteUrl ?? SITE_ORIGIN + seo.image.path;
      this.setTag('property', 'og:image', url);
      this.setTag('property', 'og:image:alt', seo.image.alt);
      this.setTag('property', 'og:image:type', seo.image.type);
      this.setTag('name', 'twitter:image', url);
      this.setTag('name', 'twitter:image:alt', seo.image.alt);
    }
    if (seo.structuredData) {
      const script = this.document.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-kora-seo', '');
      script.textContent = JSON.stringify(seo.structuredData).replace(/</g, '\\u003c');
      this.document.head.appendChild(script);
    }
  }

  setCanonical(path?: string): void {
    const links = Array.from(this.document.head.querySelectorAll<HTMLLinkElement>('link[rel="canonical"]'));
    if (!path) { links.forEach(link => link.remove()); return; }
    const link = links.shift() ?? this.document.createElement('link');
    link.setAttribute('rel', 'canonical');
    link.setAttribute('href', SITE_ORIGIN + path);
    if (!link.parentNode) this.document.head.appendChild(link);
    links.forEach(duplicate => duplicate.remove());
  }

  // Never leave homepage-specific social URLs, images or schema on other routes.
  clearPageDetails(): void {
    for (const key of ['og:url', 'og:image', 'og:image:alt', 'og:image:type', 'og:locale']) {
      this.setTag('property', key);
    }
    for (const key of ['twitter:image', 'twitter:image:alt']) {
      this.setTag('name', key);
    }
    this.document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((link) => link.remove());
    this.document.head.querySelectorAll('script[data-kora-seo]').forEach((script) => script.remove());
  }

  private setTag(attribute: 'name' | 'property', key: string, content?: string): void {
    const selector = attribute + '="' + key + '"';
    const tags = this.meta.getTags(selector);
    if (content === undefined) {
      tags.forEach((tag) => this.meta.removeTagElement(tag));
      return;
    }
    this.meta.updateTag({ [attribute]: key, content }, selector);
    tags.slice(1).forEach((tag) => this.meta.removeTagElement(tag));
  }
}
