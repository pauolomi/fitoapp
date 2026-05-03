'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Tractament, TractamentProducte, ParcelaGeoFeature } from '@/lib/types';
import { parcelesFromGeoJson } from '@/lib/parceles';
import { format } from 'date-fns';
import { ca } from 'date-fns/locale';

interface TractamentItem {
  tractament: Tractament;
  productes: TractamentProducte[];
  parceles: ParcelaGeoFeature[];
}

export default function TractamentsPage() {
  const router = useRouter();
  const [items, setItems] = useState<TractamentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [parcelaMap, setParcelaMap] = useState<Record<string, ParcelaGeoFeature>>({});

  useEffect(() => {
    fetch('/parceles.geojson').then(r => r.json()).then(geo => {
      const all = parcelesFromGeoJson(geo);
      const m: Record<string, ParcelaGeoFeature> = {};
      all.forEach(p => { m[p.uid] = p; });
      setParcelaMap(m);
    });
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    const supabase = createClient();
    const { data: tractaments } = await supabase
      .from('tractaments')
      .select('*')
      .order('data', { ascending: false });

    if (!tractaments) { setLoading(false); return; }

    const itemsData: TractamentItem[] = await Promise.all(
      tractaments.map(async t => {
        const { data: prods } = await supabase
          .from('tractament_productes')
          .select('*, producte:productes(*)')
          .eq('tractament_id', t.id);
        return {
          tractament: t,
          productes: prods ?? [],
          parceles: [],
        };
      })
    );
    setItems(itemsData);
    setLoading(false);
  }

  if (loading) return <div className="flex items-center justify-center h-full text-gray-400">Carregant...</div>;

  return (
    <div className="flex flex-col h-full">
      <div className="bg-green-700 text-white px-4 py-3 shrink-0 flex items-center justify-between">
        <div>
          <h1 className="font-bold">Historial tractaments</h1>
          <p className="text-xs text-green-200">{items.length} tractament{items.length !== 1 ? 's' : ''} registrat{items.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => router.push('/quadern')}
          className="bg-white/20 hover:bg-white/30 text-white text-xs px-3 py-1.5 rounded-lg transition-colors"
        >
          📋 Quadern PDF
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-3">
        {items.length === 0 && (
          <div className="text-center text-gray-400 mt-16">
            <div className="text-4xl mb-3">🌿</div>
            <p>Encara no hi ha tractaments registrats</p>
            <p className="text-sm mt-1">Ves al Mapa per iniciar un tractament</p>
          </div>
        )}

        {items.map(({ tractament: t, productes }) => {
          const parcelesT = t.parceles_ids.map(id => parcelaMap[id]).filter(Boolean);
          const dataStr = format(new Date(t.data), "d 'de' MMMM yyyy", { locale: ca });

          return (
            <div key={t.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              {/* Cap */}
              <div className="bg-green-50 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="font-semibold text-green-800 text-sm">{dataStr}</p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {parcelesT.map(p => p.nom).join(', ') || t.parceles_ids.join(', ')}
                  </p>
                </div>
                <span className="text-xs bg-green-700 text-white px-2 py-1 rounded-full">
                  {t.volum_caldo_l_ha} L/ha
                </span>
              </div>

              {/* Cos */}
              <div className="px-4 py-3 space-y-1.5">
                {t.plaga_malaltia && (
                  <p className="text-xs text-gray-600"><span className="font-medium">Plaga/malaltia:</span> {t.plaga_malaltia}</p>
                )}
                {t.condicions_meteo && (
                  <p className="text-xs text-gray-600"><span className="font-medium">Meteo:</span> {t.condicions_meteo}</p>
                )}
                {t.maquina && (
                  <p className="text-xs text-gray-600"><span className="font-medium">Màquina:</span> {t.maquina}</p>
                )}

                <div className="mt-2 border-t border-gray-100 pt-2">
                  {productes.map(tp => (
                    <div key={tp.id} className="flex items-center justify-between py-1">
                      <div>
                        <p className="text-xs font-medium">{tp.producte?.nom_comercial}</p>
                        <p className="text-xs text-gray-400">{tp.producte?.materia_activa}</p>
                      </div>
                      <div className="text-right text-xs">
                        <p className="font-medium">{tp.quantitat_l_ha} {tp.unitat}/ha</p>
                        <p className="text-gray-400">{tp.quantitat_total} {tp.unitat} total</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
