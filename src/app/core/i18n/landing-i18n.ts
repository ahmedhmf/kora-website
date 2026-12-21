import { inject, Injectable } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { provideTransloco, TranslocoLoader, TranslocoService, Translation } from '@jsverse/transloco';
import { map, of } from 'rxjs';
import en from './en.json';
import ar from './ar.json';

export type LandingLanguage = 'en' | 'ar';

// Bundle dictionaries, so SSR and hydration never need a translation HTTP request.
@Injectable({ providedIn: 'root' })
export class LandingTranslationLoader implements TranslocoLoader {
  getTranslation(lang: string) {
    return of<Translation>(lang === 'ar' ? ar : en);
  }
}

export function provideLandingTranslations() {
  return provideTransloco({
    config: {
      availableLangs: ['en', 'ar'],
      defaultLang: 'en',
      fallbackLang: 'en',
      reRenderOnLangChange: true,
      prodMode: true,
    },
    loader: LandingTranslationLoader,
  });
}

// The URL is the only landing-language authority. Resolve before activation,
// including prerendering and direct entry on /ar.
export const resolveLandingLanguage: ResolveFn<LandingLanguage> = (route) => {
  const language: LandingLanguage = route.data['language'] === 'ar' ? 'ar' : 'en';
  const transloco = inject(TranslocoService);
  return transloco.load(language).pipe(map(() => {
    transloco.setActiveLang(language);
    return language;
  }));
};
