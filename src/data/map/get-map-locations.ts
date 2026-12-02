import { getCollection } from 'astro:content';

import { mapLocations, type MapLocation } from './map-locations';

export type MapMarket = 'cdmx' | 'tijuana';

export type MarketMapLocation = MapLocation & {
  market: MapMarket;
};

const auxiliaryLocations: MarketMapLocation[] = mapLocations
  .filter((location) => location.category !== 'venta')
  .map((location) => ({
    ...location,
    market: 'cdmx',
  }));

export async function getMapLocations(): Promise<MarketMapLocation[]> {
  const projects = await getCollection('projects');

  const projectLocations: MarketMapLocation[] = projects.flatMap((project) => {
    const { location } = project.data;

    const homeMap = location.map?.home;
    const coordinates = location.coordinates;

    if (homeMap?.visible !== true || !coordinates) {
      return [];
    }

    return [
      {
        id: project.id,
        name: project.data.name,
        lat: coordinates.lat,
        lng: coordinates.lng,
        category: homeMap.category,
        market: location.market,
      },
    ];
  });

  projectLocations.sort((a, b) =>
    a.name.localeCompare(b.name, 'es', {
      sensitivity: 'base',
    }),
  );

  return [...projectLocations, ...auxiliaryLocations];
}
