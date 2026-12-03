import type { CollectionEntry } from 'astro:content';

import { SEO_CONFIG } from '../../config/seo';

import { getProjectSchemaId } from './project-schema';

import type { SchemaNode } from './structured-data';

type ZoneEntry = CollectionEntry<'zones'>;

type ProjectEntry = CollectionEntry<'projects'>;

/*
 * Identificadores permanentes de zonas.
 */

export function getZoneCanonicalUrl(zoneId: string): string {
  return new URL(`/zonas/${zoneId}/`, SEO_CONFIG.siteUrl).href;
}

export function getZoneSchemaId(zoneId: string): string {
  return `${getZoneCanonicalUrl(zoneId)}#place`;
}

/*
 * Entidad semántica de una zona geográfica.
 */

export function buildZoneSchema(
  zone: ZoneEntry,
  projects: readonly ProjectEntry[] = [],
): SchemaNode {
  const { name, hero, intro } = zone.data;

  const canonicalUrl = getZoneCanonicalUrl(zone.id);

  const relatedProjects = projects.filter(
    (project) =>
      project.data.detail?.visible === true &&
      project.data.location.zone === zone.id &&
      project.data.location.market === zone.data.market,
  );

  return {
    '@type': 'Place',

    '@id': getZoneSchemaId(zone.id),

    name,

    description: intro.body.join(' '),

    url: canonicalUrl,

    mainEntityOfPage: {
      '@id': `${canonicalUrl}#webpage`,
    },

    containedInPlace: {
      '@type': 'Place',
      name: hero.subtitle,
    },

    ...(relatedProjects.length > 0
      ? {
          containsPlace: relatedProjects.map((project) => ({
            '@id': getProjectSchemaId(project.id),
          })),
        }
      : {}),
  };
}
