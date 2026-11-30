/**
 * Registro de modificaciones significativas por URL.
 *
 * Las fechas corresponden a cambios publicados en producción.
 * Formato: YYYY-MM-DD.
 *
 * No actualizar automáticamente durante cada build.
 */

export const SEO_LASTMOD: Readonly<Partial<Record<string, string>>> = {
  // Páginas corporativas
  '/': '2026-11-27',
  '/proyectos-en-venta/': '2026-11-27',
  '/proyectos-entregados/': '2026-11-27',
  '/socios-estrategicos/': '2026-11-27',

  // Proyectos
  '/proyectos/cova-chilpancingo/': '2026-11-27',
  '/proyectos/naos-resort-living/': '2026-11-27',
  '/proyectos/porttica/': '2026-11-27',
  '/proyectos/sennse-hamburgo/': '2026-11-27',
  '/proyectos/sennse-juarez/': '2026-11-27',
  '/proyectos/sennse-liverpool/': '2026-11-27',
  '/proyectos/sennse-vasconcelos/': '2026-11-27',
  '/proyectos/the-wavve/': '2026-11-27',

  // Zonas
  '/zonas/condesa/': '2026-11-27',
  '/zonas/juarez/': '2026-11-27',
};

/**
 * Obtiene y valida la fecha de modificación de una ruta.
 *
 * Si no existe una fecha registrada, el sitemap puede
 * publicar la URL sin lastmod.
 */

export function getPageLastmod(route: string): string | undefined {
  const value = SEO_LASTMOD[route];

  if (value === undefined) {
    return undefined;
  }

  const validFormat = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const parsedDate = new Date(`${value}T00:00:00Z`);

  if (
    !validFormat ||
    Number.isNaN(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`[SEO] Invalid lastmod for ${route}: ${value}`);
  }

  return value;
}
