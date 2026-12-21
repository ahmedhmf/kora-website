export const SITE_ORIGIN = 'https://korafc.com';
export const KORA_INSTAGRAM = 'https://www.instagram.com/koraballs/';

export interface PageSeo {
  title: string;
  description: string;
  indexable?: boolean;
  language?: 'en' | 'ar';
  alternates?: Readonly<Record<string, string>>;
  image?: { path: string; alt: string; type: string; absoluteUrl?: string };
  structuredData?: object;
}

const LANDING_ALTERNATES = { en: '/', ar: '/ar', 'x-default': '/' } as const;

export const HOME_SEO: PageSeo = {
  language: 'en',
  alternates: LANDING_ALTERNATES,
  title: 'KORA® | Footballs & Handballs in Egypt',
  description: 'Explore KORA match and training footballs and handballs for players, clubs and academies in Egypt. Egyptian design, German engineering.',
  image: {
    path: '/assets/kora/Home.webp',
    alt: 'KORA footballer in motion',
    type: 'image/webp',
  },
  structuredData: {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': SITE_ORIGIN + '/#website',
        url: SITE_ORIGIN + '/',
        name: 'KORA',
        inLanguage: ['en', 'ar'],
        publisher: { '@id': SITE_ORIGIN + '/#organization' },
      },
      {
        '@type': 'Organization',
        '@id': SITE_ORIGIN + '/#organization',
        name: 'Talha Store',
        url: SITE_ORIGIN + '/',
        email: 'info@korafc.com',
        brand: { '@id': SITE_ORIGIN + '/#brand' },
      },
      {
        '@type': 'Brand',
        '@id': SITE_ORIGIN + '/#brand',
        name: 'KORA',
        url: SITE_ORIGIN + '/',
        logo: SITE_ORIGIN + '/assets/kora/Logomark.svg',
        sameAs: [KORA_INSTAGRAM],
        slogan: 'Designed in Egypt, Engineered in Germany',
      },
    ],
  },
};

export const AR_HOME_SEO: PageSeo = {
  language: 'ar',
  alternates: LANDING_ALTERNATES,
  title: 'كورا KORA® | كرات قدم وكرات يد في مصر',
  description: 'اكتشف كرات القدم للمباريات والتدريب وكرات اليد من كورا للاعبين والأندية والأكاديميات في مصر. تصميم مصري وهندسة ألمانية.',
  image: {
    path: '/assets/kora/Home.webp',
    alt: 'لاعب كرة قدم من كورا أثناء الحركة',
    type: 'image/webp',
  },
  structuredData: {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    '@id': SITE_ORIGIN + '/ar#webpage',
    url: SITE_ORIGIN + '/ar',
    name: 'كورا | كرات قدم وكرات يد في مصر',
    inLanguage: 'ar',
    isPartOf: { '@id': SITE_ORIGIN + '/#website' },
    about: { '@id': SITE_ORIGIN + '/#brand' },
  },
};

export const PRIVACY_SEO: PageSeo = {
  language: 'en',
  title: 'Privacy Policy | KORA®',
  description: 'How KORA, a brand owned by Talha Store in Egypt, handles website enquiries, newsletter data and optional analytics.',
};

export const LEGAL_SEO: PageSeo = {
  language: 'en',
  title: 'Legal Information | KORA®',
  description: 'Official company and contact information for the KORA brand, owned by Talha Store in Egypt.',
};

export const NOT_FOUND_SEO: PageSeo = {
  language: 'en',
  title: 'Page not found | KORA®',
  description: 'The page you requested could not be found. Return to the KORA homepage.',
  indexable: false,
};

const RETURN_ALTERNATES = { en: '/return-policy', ar: '/ar/return-policy', 'x-default': '/return-policy' } as const;

export const RETURN_SEO: PageSeo = {
  language: 'en', alternates: RETURN_ALTERNATES,
  title: 'Returns & Manufacturing Warranty | KORA®',
  description: 'Learn about KORA’s 14-day returns, defective-product remedies and two-year manufacturing warranty in Egypt.',
};
export const AR_RETURN_SEO: PageSeo = {
  language: 'ar', alternates: RETURN_ALTERNATES,
  title: 'سياسة الاسترجاع وضمان التصنيع | كورا',
  description: 'تعرف على سياسة الاستبدال والاسترجاع لدى كورا في مصر وضمان عيوب التصنيع لمدة سنتين وحقوقك عند وجود عيب بالمنتج.',
};
// Shipping arrangements are still provisional. Make the information accessible to
// shoppers, but keep it out of search until delivery terms have been finalized.
export const SHIPPING_SEO: PageSeo = {
  language: 'en', indexable: false,
  title: 'Shipping & Delivery | KORA®',
  description: 'Information about current KORA delivery arrangements and shipping availability for orders within Egypt.',
};
export const AR_SHIPPING_SEO: PageSeo = {
  language: 'ar', indexable: false,
  title: 'سياسة الشحن والتوصيل | كورا',
  description: 'معلومات عن ترتيبات الشحن الحالية لدى كورا وتوفر توصيل الطلبات داخل مصر.',
};
