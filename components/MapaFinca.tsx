'use client';

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { ParcelaGeoFeature } from '@/lib/types';

const PNOA_URL =
  'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0' +
  '&LAYER=OI.OrthoimageCoverage&STYLE=default&FORMAT=image/jpeg' +
  '&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}';

const CENTER: L.LatLngExpression = [41.5508, 0.6981];

interface Props {
  parceles: ParcelaGeoFeature[];
  selected: Set<string>;
  onToggle: (uid: string) => void;
}

export default function MapaFinca({ parceles, selected, onToggle }: Props) {
  const mapRef = useRef<L.Map | null>(null);
  const polygonsRef = useRef<Map<string, L.Polygon>>(new Map());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: CENTER,
      zoom: 16,
      zoomControl: true,
    });

    // Capa base PNOA (IGN)
    L.tileLayer(PNOA_URL, {
      attribution: '© IGN España — PNOA',
      maxZoom: 20,
      tileSize: 256,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      polygonsRef.current.clear();
    };
  }, []);

  // Dibuixar / actualitzar polígons
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    // Eliminar polígons anteriors
    polygonsRef.current.forEach(p => p.remove());
    polygonsRef.current.clear();

    parceles.forEach(feat => {
      const isSelected = selected.has(feat.uid);
      // Leaflet usa [lat, lng], el GeoJSON té [lng, lat]
      const latlngs = feat.coordinates.map(([lng, lat]) => [lat, lng] as L.LatLngExpression);

      const polygon = L.polygon(latlngs, {
        color: isSelected ? '#2e7d32' : '#f9a825',
        fillColor: isSelected ? '#2e7d32' : '#f9a825',
        fillOpacity: isSelected ? 0.45 : 0.2,
        weight: isSelected ? 3 : 2,
      }).addTo(map);

      polygon.bindTooltip(
        `<strong>${feat.nom}</strong><br/>${feat.superficie_ha.toFixed(2)} ha`,
        { permanent: false, direction: 'center', className: 'parcel-tooltip' }
      );

      polygon.on('click', () => onToggle(feat.uid));
      polygonsRef.current.set(feat.uid, polygon);
    });

    // Zoom a les parcel·les si és la primera càrrega
    if (parceles.length > 0 && polygonsRef.current.size > 0) {
      const group = L.featureGroup(Array.from(polygonsRef.current.values()));
      map.fitBounds(group.getBounds(), { padding: [30, 30] });
    }
  }, [parceles, selected, onToggle]);

  return (
    <>
      <style>{`
        .parcel-tooltip { background: white; border: none; box-shadow: 0 2px 8px rgba(0,0,0,0.2); border-radius: 6px; font-size: 12px; }
        .parcel-tooltip::before { display: none; }
        .leaflet-control-attribution { font-size: 9px; }
      `}</style>
      <div ref={containerRef} className="w-full h-full" />
    </>
  );
}
