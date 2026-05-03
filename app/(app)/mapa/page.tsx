'use client';

import { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { parcelesFromGeoJson } from '@/lib/parceles';
import { ParcelaGeoFeature } from '@/lib/types';

// Leaflet no suporta SSR
const MapaFinca = dynamic(() => import('@/components/MapaFinca'), { ssr: false, loading: () => <div className="w-full h-full bg-gray-100 animate-pulse" /> });

export default function MapaPage() {
  const router = useRouter();
  const [parceles, setParceles] = useState<ParcelaGeoFeature[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    fetch('/parceles.geojson')
      .then(r => r.json())
      .then(geo => setParceles(parcelesFromGeoJson(geo)));
  }, []);

  const handleToggle = useCallback((uid: string) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  }, []);

  function handleNouTractament() {
    if (selected.size === 0) return;
    const ids = Array.from(selected).join(',');
    router.push(`/tractaments/nou?parceles=${encodeURIComponent(ids)}`);
  }

  const totalHa = Array.from(selected)
    .map(uid => parceles.find(p => p.uid === uid)?.superficie_ha ?? 0)
    .reduce((a, b) => a + b, 0);

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="bg-green-700 text-white px-4 py-3 flex items-center justify-between shrink-0">
        <div>
          <h1 className="font-bold text-base">Finca Olomi</h1>
          <p className="text-xs text-green-200">Toca una parcel·la per seleccionar-la</p>
        </div>
        <div className="text-right text-xs text-green-200">
          <div className="text-white font-semibold text-sm">{parceles.length} parcel·les</div>
          Ortofoto PNOA (IGN)
        </div>
      </div>

      {/* Mapa */}
      <div className="flex-1 relative">
        <MapaFinca parceles={parceles} selected={selected} onToggle={handleToggle} />

        {/* Llegenda parcel·les */}
        <div className="absolute top-2 left-2 right-2 z-[1000] bg-white/90 backdrop-blur rounded-xl shadow-md p-2">
          <p className="text-xs text-gray-500 font-medium mb-1.5">Parcel·les — toca per seleccionar:</p>
          <div className="flex flex-wrap gap-1.5">
            {parceles.map(p => (
              <button
                key={p.uid}
                onClick={() => handleToggle(p.uid)}
                className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                  selected.has(p.uid)
                    ? 'bg-green-700 text-white border-green-700'
                    : 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                }`}
              >
                {p.nom}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Barra inferior selecció */}
      {selected.size > 0 && (
        <div className="bg-white border-t border-gray-200 p-3 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <div>
              <span className="text-sm font-semibold text-green-700">
                {selected.size} parcel·la{selected.size > 1 ? 'es' : ''} seleccionada{selected.size > 1 ? 'es' : ''}
              </span>
              <span className="text-xs text-gray-500 ml-2">({totalHa.toFixed(2)} ha total)</span>
            </div>
            <button onClick={() => setSelected(new Set())} className="text-xs text-red-500 hover:text-red-700">
              Netejar
            </button>
          </div>
          <div className="flex flex-wrap gap-1 mb-3">
            {Array.from(selected).map(uid => {
              const p = parceles.find(x => x.uid === uid);
              return (
                <span key={uid} className="inline-flex items-center gap-1 bg-green-100 text-green-800 text-xs rounded-full px-2 py-0.5">
                  {p?.nom ?? uid}
                  <button onClick={() => handleToggle(uid)} className="hover:text-red-500 font-bold">×</button>
                </span>
              );
            })}
          </div>
          <button
            onClick={handleNouTractament}
            className="w-full bg-green-700 hover:bg-green-800 text-white font-semibold rounded-xl py-2.5 text-sm transition-colors"
          >
            🌿 Nou tractament amb aquestes parcel·les
          </button>
        </div>
      )}
    </div>
  );
}
