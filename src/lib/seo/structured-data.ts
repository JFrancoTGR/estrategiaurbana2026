import { SEO_CONFIG } from '../../config/seo';
import { getPageLastmod } from '../../config/seo-lastmod';

export type SchemaNode = Record<string, unknown>;

interface PageSchemaInput {
  pathname: string;
  canonicalUrl: string;
  title: string;
  description: string;
  mainEntityId?: string;
}

/*
 * Identificadores permanentes de entidades globales.
 */

const siteUrl = new URL('/', SEO_CONFIG.siteUrl).href;

export const SCHEMA_IDS = {
  organization: `${siteUrl}#organization`,
  website: `${siteUrl}#website`,
} as const;

/*
 * Páginas que representan colecciones de contenido.
 */

const collectionRoutes = new Set([
  '/proyectos-en-venta/',
  '/proyectos-entregados/',
  '/socios-estrategicos/',
]);

/*
 * Identidad corporativa.
 */

export function buildOrganizationSchema(): SchemaNode {
  const organization = SEO_CONFIG.organization;

  return {
    '@type': 'Organization',
    '@id': SCHEMA_IDS.organization,

    name: organization.name,

    url: siteUrl,

    description: organization.description,

    logo: {
      '@type': 'ImageObject',

      url: new URL(organization.logo, SEO_CONFIG.siteUrl).href,
    },

    sameAs: [...organization.sameAs],
  };
}

/*
 * Identidad del sitio web.
 */

export function buildWebsiteSchema(): SchemaNode {
  return {
    '@type': 'WebSite',
    '@id': SCHEMA_IDS.website,

    url: siteUrl,

    name: SEO_CONFIG.siteName,

    inLanguage: SEO_CONFIG.language,

    publisher: {
      '@id': SCHEMA_IDS.organization,
    },
  };
}

/*
 * Identidad individual de cada página.
 */

export function buildWebPageSchema(input: PageSchemaInput): SchemaNode {
  const { pathname, canonicalUrl, title, description, mainEntityId } = input;

  const resolvedMainEntityId =
    mainEntityId ?? (pathname === '/' ? SCHEMA_IDS.organization : undefined);

  const lastmod = getPageLastmod(pathname);

  const pageType = collectionRoutes.has(pathname)
    ? 'CollectionPage'
    : 'WebPage';

  return {
    '@type': pageType,
    '@id': `${canonicalUrl}#webpage`,

    url: canonicalUrl,

    name: title,

    description,

    inLanguage: SEO_CONFIG.language,

    isPartOf: {
      '@id': SCHEMA_IDS.website,
    },

    publisher: {
      '@id': SCHEMA_IDS.organization,
    },

    ...(lastmod ? { dateModified: lastmod } : {}),

    ...(resolvedMainEntityId
      ? {
          mainEntity: {
            '@id': resolvedMainEntityId,
          },
        }
      : {}),
  };
}

/*
 * Consolidación del grafo semántico de cada página.
 */

export function buildStructuredData(
  input: PageSchemaInput,
  additionalNodes: SchemaNode[] = [],
) {
  const graph: SchemaNode[] = [];

  /*
   * La definición completa de la organización
   * y del sitio web vive en el Home.
   */

  if (input.pathname === '/') {
    graph.push(buildOrganizationSchema(), buildWebsiteSchema());
  }

  graph.push(buildWebPageSchema(input), ...additionalNodes);

  return {
    '@context': 'https://schema.org',
    '@graph': graph,
  };
}

/*
 * Serialización segura para scripts JSON-LD.
 */

export function serializeStructuredData(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
