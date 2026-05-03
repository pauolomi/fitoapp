import { ParcelaGeoFeature } from './types';

let cached: ParcelaGeoFeature[] | null = null;

export async function getParcelesGeo(): Promise<ParcelaGeoFeature[]> {
  if (cached) return cached;
  const res = await fetch('/parceles.geojson');
  const geojson = await res.json();
  cached = geojson.features.map((f: any) => ({
    uid: f.properties.uid,
    nom: f.properties.nom,
    superficie_ha: f.properties.superficie_ha,
    coordinates: f.geometry.coordinates[0] as [number, number][],
  }));
  return cached!;
}

export function parcelesFromGeoJson(geojson: any): ParcelaGeoFeature[] {
  return geojson.features.map((f: any) => ({
    uid: f.properties.uid,
    nom: f.properties.nom,
    superficie_ha: f.properties.superficie_ha,
    coordinates: f.geometry.coordinates[0] as [number, number][],
  }));
}
