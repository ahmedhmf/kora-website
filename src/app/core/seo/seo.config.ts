export const SITE_ORIGIN = 'https://korafc.com';
export const KORA_INSTAGRAM = 'https://www.instagram.com/koraballs/';

export interface PageSeo {
  title: string;
  description: string;
  indexable?: boolean;
  image?: { path: string; alt: string; type: string };
  structuredData?: object;
}

export const HOME_SEO: PageSeo = {
  title: 'KORA® | Performance Footballs & Handballs in Egypt',
  description: 'Discover KORA footballs and handballs for matches, training and clubs in Egypt. Designed in Egypt, engineered in Germany and built for performance.',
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

export const PRIVACY_SEO: PageSeo = {
  title: 'Privacy Policy | KORA®',
  description: 'How KORA, a brand owned by Talha Store in Egypt, handles website enquiries and newsletter data.',
};

export const LEGAL_SEO: PageSeo = {
  title: 'Legal Information | KORA®',
  description: 'Official company and contact information for the KORA brand, owned by Talha Store in Egypt.',
};

export const NOT_FOUND_SEO: PageSeo = {
  title: 'Page not found | KORA®',
  description: 'The page you requested could not be found. Return to the KORA homepage.',
  indexable: false,
};
