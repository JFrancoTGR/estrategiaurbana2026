import { SEO_CONFIG } from '../../config/seo';

import type { SchemaNode } from './structured-data';

interface BreadcrumbItem {
  name: string;
  path: string;
}

/*
 * Normalizacion de URLs canonicas.
 */

function getCanonicalUrl(path: string): string {
  const normalizedPath = path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;

  return new URL(normalizedPath, SEO_CONFIG.siteUrl).href;
}

/*
 * Identificador permanente del breadcrumb.
 */

export function getBreadcrumbSchemaId(path: string): string {
  return `${getCanonicalUrl(path)}#breadcrumb`;
}

/*
 * Construccion de la jerarquia semantica.
 */

export function buildBreadcrumbSchema(
  items: readonly BreadcrumbItem[],
): SchemaNode {
  if (items.length < 2) {
    throw new Error('[SEO] BreadcrumbList requires at least two items.');
  }

  const currentPage = items[items.length - 1]!;

  return {
    '@type': 'BreadcrumbList',

    '@id': getBreadcrumbSchemaId(currentPage.path),

    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',

      position: index + 1,

      name: item.name,

      item: getCanonicalUrl(item.path),
    })),
  };
}
