import { SEO_CONFIG } from '../../config/seo';

import type { SchemaNode } from './structured-data';

/*
 * Identificador permanente de una colección.
 */

export function getCollectionSchemaId(path: string): string {
  const normalizedPath =
    path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`;

  const canonicalUrl = new URL(
    normalizedPath,
    SEO_CONFIG.siteUrl,
  ).href;

  return `${canonicalUrl}#itemlist`;
}

/*
 * Construcción de una colección semántica.
 */

export function buildCollectionSchema(
  path: string,
  name: string,
  items: readonly SchemaNode[],
): SchemaNode {
  return {
    '@type': 'ItemList',

    '@id': getCollectionSchemaId(path),

    name,

    numberOfItems: items.length,

    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',

      position: index + 1,

      item,
    })),
  };
}