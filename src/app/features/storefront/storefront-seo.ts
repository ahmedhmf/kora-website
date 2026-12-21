import { DestroyRef, inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { SeoService } from '../../core/seo/seo.service';

// Scoped to the shop shell. Don't leave product metadata on the existing brand pages.
@Injectable()
export class StorefrontSeo {
  private readonly title = inject(Title);
  private readonly meta = inject(Meta);
  private readonly seo = inject(SeoService);
  private readonly fields = [
    { name: 'description' },
    { name: 'robots' },
    { property: 'og:title' },
    { property: 'og:description' },
    { name: 'twitter:title' },
    { name: 'twitter:description' },
    { name: 'twitter:card' },
  ] as const;

  constructor() {
    const title = this.title.getTitle();
    const tags = this.fields.map((field) => {
      const selector = 'name' in field ? `name="${field.name}"` : `property="${field.property}"`;
      return { selector, field, content: this.meta.getTag(selector)?.content };
    });
    inject(DestroyRef).onDestroy(() => {
      this.title.setTitle(title);
      for (const tag of tags) {
        if (tag.content === undefined) this.meta.removeTag(tag.selector);
        else this.meta.updateTag({ ...tag.field, content: tag.content }, tag.selector);
      }
    });
  }

  update(title: string, description: string, indexable = true): void {
    this.seo.apply({ title, description, indexable });
  }
}
