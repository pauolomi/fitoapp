'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase';
import { Tractament, TractamentProducte, ParcelaGeoFeature } from '@/lib/types';
import { parcelesFromGeoJson } from '@/lib/parceles';
import { generarQuadernPDF } from '@/lib/pdf';
import { format } from 'date-fns';
import { ca } from 'date-fns/locale';

export default function QuadernPage() {
  const any = new Date().getFullYear();
  const [dataInici, setDataInici] = useState(`${any}-01-01`);
  const [dataFi, setDataFi] = useState(new Date().toISOString().slice(0, 10));
  const [aplicador, setAplicador] = useState('');
  const [carnet, setCarnet] = useState('');
  const [tractaments, setTractaments] = useState<Tractament[]>([]);
  const [previewed, setPreviewed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);

  async function handlePreview() {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('tractaments')
      .select('*')
      .gte('data', dataInici)
      .lte('data', dataFi)
      .order('data');
    setTractaments(data ?? []);
    setPreviewed(true);
    setLoading(false);
  }

  async function handleGenerar() {
    setGenerating(true);
    const supabase = createClient();
    const geo = await fetch('/parceles.geojson').then(r => r.json());
    const allParceles = parcelesFromGeoJson(geo);
    const parcelaMap: Record<string, ParcelaGeoFeature> = {};
    allParceles.forEach(p => { parcelaMap[p.uid] = p; });

    const items = await Promise.all(
      tractaments.map(async t => {
        const { data: prods } = await supabase
          .from('tractament_productes')
          .select('*, producte:productes(*)')
          .eq('tractament_id', t.id);
        return {
          tractament: t,
          productes: (prods ?? []) as TractamentProducte[],
          parceles: t.parceles_ids.map(id => parcelaMap[id]).filter(Boolean),
        };
      })
    );

    generarQuadernPDF(items, {
      aplicador: aplicador || undefined,
      carnet: carnet || undefined,
      dataInici: format(new Date(dataInici), 'dd/MM/yyyy', { locale: ca }),
      dataFi: format(new Date(dataFi), 'dd/MM/yyyy', { locale: ca }),
    });
    setGenerating(false);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-green-700 text-white px-4 py-3 shrink-0">
        <h1 className="font-bold">Quadern de Camp</h1>
        <p className="text-xs text-green-200">Generació del quadern oficial (PDF)</p>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-5">
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-green-700">Rang de dates</h2>
          <Field label="Data d'inici" type="date" value={dataInici} onChange={v => { setDataInici(v); setPreviewed(false); }} />
          <Field label="Data de fi" type="date" value={dataFi} onChange={v => { setDataFi(v); setPreviewed(false); }} />
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-green-700">Dades de l'aplicador</h2>
          <Field label="Nom de l'aplicador (opcional)" value={aplicador} onChange={setAplicador} />
          <Field label="Nº carnet fitosanitari (opcional)" value={carnet} onChange={setCarnet} />
        </section>

        <button
          onClick={handlePreview}
          disabled={loading}
          className="w-full border-2 border-green-700 text-green-700 font-semibold rounded-xl py-2.5 hover:bg-green-50 transition-colors disabled:opacity-50"
        >
          {loading ? 'Cercant...' : '👁 Previsualitzar tractaments'}
        </button>

        {previewed && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="font-semibold text-green-700 mb-3">
              {tractaments.length} tractament{tractaments.length !== 1 ? 's' : ''} trobat{tractaments.length !== 1 ? 's' : ''}
            </p>
            {tractaments.length === 0 ? (
              <p className="text-sm text-gray-400">No hi ha tractaments en el rang seleccionat</p>
            ) : (
              <div className="space-y-2">
                {tractaments.map(t => (
                  <div key={t.id} className="flex items-center justify-between text-sm border-b border-gray-100 pb-2">
                    <span className="font-medium">{format(new Date(t.data), "d MMM yyyy", { locale: ca })}</span>
                    <span className="text-gray-500 text-xs">
                      {t.parceles_ids.length} parcel·la{t.parceles_ids.length !== 1 ? 'es' : ''} · {t.volum_caldo_l_ha} L/ha
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="p-4 bg-white border-t border-gray-200 shrink-0">
        <button
          onClick={handleGenerar}
          disabled={generating || !previewed || tractaments.length === 0}
          className="w-full bg-red-700 hover:bg-red-800 disabled:bg-gray-300 disabled:text-gray-400 text-white font-semibold rounded-xl py-3 transition-colors"
        >
          {generating ? 'Generant PDF...' : '📥 Descarregar PDF'}
        </button>
      </div>
    </div>
  );
}

function Field({ label, type = 'text', value, onChange }: { label: string; type?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input type={type} value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
    </div>
  );
}
