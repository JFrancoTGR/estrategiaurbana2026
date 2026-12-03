import type { CollectionEntry } from 'astro:content';

import { SEO_CONFIG } from '../../config/seo';

import type { SchemaNode } from './structured-data';

type ProjectEntry = CollectionEntry<'projects'>;

/*
 * Identificadores permanentes de proyectos.
 */

export function getProjectCanonicalUrl(projectId: string): string {
  return new URL(`/proyectos/${projectId}/`, SEO_CONFIG.siteUrl).href;
}

export function getProjectSchemaId(projectId: string): string {
  return `${getProjectCanonicalUrl(projectId)}#project`;
}

/*
 * Normalización de métricas numéricas.
 */

function parsePositiveInteger(value?: string): number | undefined {
  if (!value || !/^\d+$/.test(value.trim())) {
    return undefined;
  }

  const number = Number(value);

  return Number.isSafeInteger(number) && number > 0 ? number : undefined;
}

/*
 * Entidad semántica de un desarrollo inmobiliario.
 */

export function buildProjectSchema(
  project: ProjectEntry,
  imagePath: string,
  zoneSchemaId?: string,
): SchemaNode {
  const { name, seo, detail, location } = project.data;

  if (detail?.visible !== true || !seo) {
    throw new Error(`[SEO] Project "${project.id}" has no public detail.`);
  }

  const canonicalUrl = getProjectCanonicalUrl(project.id);

  const unitsMetric = detail.metrics.find((metric) => metric.key === 'units');

  const levelsMetric = detail.metrics.find((metric) => metric.key === 'levels');

  const units = parsePositiveInteger(unitsMetric?.value);
  const levels = parsePositiveInteger(levelsMetric?.value);

  return {
    '@type': 'ApartmentComplex',

    '@id': getProjectSchemaId(project.id),

    name,

    description: seo.description,

    url: canonicalUrl,

    image: new URL(imagePath, SEO_CONFIG.siteUrl).href,

    mainEntityOfPage: {
      '@id': `${canonicalUrl}#webpage`,
    },

    ...(zoneSchemaId
      ? {
          containedInPlace: {
            '@id': zoneSchemaId,
          },
        }
      : {}),

    ...(location.address?.length
      ? {
          address: location.address.join(', '),
        }
      : {}),

    ...(location.coordinates
      ? {
          geo: {
            '@type': 'GeoCoordinates',

            latitude: location.coordinates.lat,

            longitude: location.coordinates.lng,
          },
        }
      : {}),

    ...(units !== undefined
      ? {
          numberOfAccommodationUnits: {
            '@type': 'QuantitativeValue',

            value: units,
          },
        }
      : {}),

    ...(levels !== undefined
      ? {
          additionalProperty: [
            {
              '@type': 'PropertyValue',

              name: levelsMetric?.label ?? 'Niveles',

              value: levels,
            },
          ],
        }
      : {}),
  };
}
