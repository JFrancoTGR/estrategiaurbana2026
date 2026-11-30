export const SEO_CONFIG = {
  siteUrl: 'https://estrategiaurbana.com.mx',

  siteName: 'Estrategia Urbana',

  organization: {
    name: 'Estrategia Urbana',

    description: 'Desarrollo inmobiliario con criterio.',

    logo: '/media/brand/logo.svg',

    sameAs: [
      'https://www.facebook.com/EstrategiaUrbanaDesarrollos',
      'https://www.instagram.com/estrategiaurbana/',
      'https://mx.linkedin.com/company/estrategia-urbana',
    ],
  },

  language: 'es-MX',

  locale: 'es_MX',

  ogType: 'website',

  defaultImage: {
    path: '/seo/corporate.jpg',
    alt: 'Estrategia Urbana — Desarrollos inmobiliarios',
    width: 1260,
    height: 709,
    type: 'image/jpeg',
  },

  twitterCard: 'summary_large_image',

  robots: {
    production: 'index, follow, max-image-preview:large',
    staging: 'noindex, nofollow',
  },
} as const;
