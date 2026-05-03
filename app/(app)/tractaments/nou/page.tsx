'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Producte, ParcelaGeoFeature } from '@/lib/types';
import { parcelesFromGeoJson } from '@/lib/parceles';
import { v4 as uuidv4 } from 'uuid';

interface ProdSeleccionat {
  producte: Producte;
  quantitat_l_ha: string;
  quantitat_total: string;
}

function NouTractamentForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const parcelesIdsParam = searchParams.get('parceles') ?? '';
  const parcelesIds = parcelesIdsParam ? parcelesIdsParam.split(',') : [];

  const [todasParcelas, setTodasParcelas] = useState<ParcelaGeoFeature[]>([]);
  const [parcelesSel, setParcelesSel] = useState<ParcelaGeoFeature[]>([]);
  const [data, setData] = useState(new Date().toISOString().slice(0, 10));
  const [volumCaldo, setVolumCaldo] = useState('');
  const [estatFenologic, setEstatFenologic] = useState('');
  const [plagaMalaltia, setPlagaMalaltia] = useState('');
  const [condicions, setCondicions] = useState('');
  const [maquina, setMaquina] = useState('');
  const [observacions, setObservacions] = useState('');
  const [aplicador, setAplicador] = useState('');
  const [productesSel, setProductesSel] = useState<ProdSeleccionat[]>([]);
  const [llistaProductes, setLlistaProductes] = useState<Producte[]>([]);
  const [filtreProducte, setFiltreProducte] = useState('');
  const [showProductes, setShowProductes] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('/parceles.geojson').then(r => r.json()).then(geo => {
      const all = parcelesFromGeoJson(geo);
      setTodasParcelas(all);
      setParcelesSel(all.filter(p => parcelesIds.includes(p.uid)));
    });
    loadProductes();
  }, []);

  async function loadProductes(filtre?: string) {
    const supabase = createClient();
    let q = supabase.from('productes').select('*').order('nom_comercial');
    if (filtre) q = q.ilike('nom_comercial', `%${filtre}%`);
    const { data } = await q;
    setLlistaProductes(data ?? []);
  }

  function afegirProducte(p: Producte) {
    if (productesSel.find(x => x.producte.id === p.id)) return;
    setProductesSel(prev => [...prev, { producte: p, quantitat_l_ha: '', quantitat_total: '' }]);
    setShowProductes(false);
  }

  function updateQuantitat(id: string, field: 'quantitat_l_ha' | 'quantitat_total', val: string) {
    setProductesSel(prev => prev.map(x => x.producte.id === id ? { ...x, [field]: val } : x));
  }

  async function handleGuardar() {
    setError('');
    if (!volumCaldo || isNaN(parseFloat(volumCaldo))) { setError('Introdueix el volum de caldo (L/ha)'); return; }
    if (productesSel.length === 0) { setError('Afegeix almenys un producte'); return; }
    for (const p of productesSel) {
      if (!p.quantitat_l_ha || !p.quantitat_total) { setError(`Quantitats incompletes per ${p.producte.nom_comercial}`); return; }
    }

    setSaving(true);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const tractamentId = uuidv4();

    const { error: errT } = await supabase.from('tractaments').insert({
      id: tractamentId,
      data,
      parceles_ids: parcelesIds,
      volum_caldo_l_ha: parseFloat(volumCaldo),
      cultiu_estat_fenologic: estatFenologic || null,
      plaga_malaltia: plagaMalaltia || null,
      condicions_meteo: condicions || null,
      maquina: maquina || null,
      observacions: observacions || null,
      aplicador: aplicador || null,
      creat_per: user?.id,
    });

    if (errT) { setError(errT.message); setSaving(false); return; }

    // Inserir productes i descomptar stock
    for (const prod of productesSel) {
      await supabase.from('tractament_productes').insert({
        id: uuidv4(),
        tractament_id: tractamentId,
        producte_id: prod.producte.id,
        quantitat_l_ha: parseFloat(prod.quantitat_l_ha),
        quantitat_total: parseFloat(prod.quantitat_total),
        unitat: prod.producte.unitat,
      });

      // Retirar del stock
      await supabase.rpc('retirar_stock', {
        p_producte_id: prod.producte.id,
        p_quantitat: parseFloat(prod.quantitat_total),
        p_tractament_id: tractamentId,
      });
    }

    setSaving(false);
    router.push('/tractaments');
  }

  const superficieTotal = parcelesSel.reduce((s, p) => s + p.superficie_ha, 0);

  return (
    <div className="flex flex-col h-full">
      <div className="bg-green-700 text-white px-4 py-3 shrink-0 flex items-center gap-3">
        <button onClick={() => router.back()} className="text-green-200 hover:text-white">←</button>
        <div>
          <h1 className="font-bold">Nou Tractament</h1>
          <p className="text-xs text-green-200">{parcelesSel.map(p => p.nom).join(', ')} · {superficieTotal.toFixed(2)} ha</p>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-5">
        {error && <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-sm">{error}</div>}

        {/* Parcel·les */}
        <section>
          <h2 className="text-sm font-semibold text-green-700 mb-2">Parcel·les seleccionades</h2>
          <div className="flex flex-wrap gap-2">
            {parcelesSel.map(p => (
              <span key={p.uid} className="bg-green-100 text-green-800 text-xs rounded-full px-3 py-1">
                {p.nom} ({p.superficie_ha.toFixed(2)} ha)
              </span>
            ))}
          </div>
        </section>

        {/* Dades generals */}
        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-green-700">Dades del tractament</h2>
          <Field label="Data *" type="date" value={data} onChange={setData} />
          <Field label="Volum de caldo (L/ha) *" type="number" value={volumCaldo} onChange={setVolumCaldo} />
          <Field label="Cultiu / Estat fenològic" value={estatFenologic} onChange={setEstatFenologic} />
          <Field label="Plaga / Malaltia / Problema" value={plagaMalaltia} onChange={setPlagaMalaltia} />
          <Field label="Condicions meteorològiques" value={condicions} onChange={setCondicions} />
          <Field label="Màquina aplicadora" value={maquina} onChange={setMaquina} />
          <Field label="Aplicador" value={aplicador} onChange={setAplicador} />
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Observacions</label>
            <textarea
              value={observacions}
              onChange={e => setObservacions(e.target.value)}
              rows={2}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>
        </section>

        {/* Productes */}
        <section>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-green-700">Productes fitosanitaris</h2>
            <button
              onClick={() => { loadProductes(); setShowProductes(true); }}
              className="text-xs bg-green-700 text-white px-3 py-1.5 rounded-lg hover:bg-green-800"
            >
              + Afegir
            </button>
          </div>

          {productesSel.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-4 border border-dashed border-gray-300 rounded-xl">
              Cap producte afegit
            </p>
          )}

          {productesSel.map(item => (
            <div key={item.producte.id} className="bg-white border border-gray-200 rounded-xl p-3 mb-2">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <p className="text-sm font-semibold">{item.producte.nom_comercial}</p>
                  <p className="text-xs text-gray-500">{item.producte.materia_activa}</p>
                </div>
                <button onClick={() => setProductesSel(prev => prev.filter(x => x.producte.id !== item.producte.id))} className="text-gray-400 hover:text-red-500 text-lg leading-none">×</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label={`Dosi (${item.producte.unitat}/ha)`} type="number" value={item.quantitat_l_ha} onChange={v => updateQuantitat(item.producte.id, 'quantitat_l_ha', v)} />
                <Field label={`Total (${item.producte.unitat})`} type="number" value={item.quantitat_total} onChange={v => updateQuantitat(item.producte.id, 'quantitat_total', v)} />
              </div>
            </div>
          ))}
        </section>

        {/* Selector productes */}
        {showProductes && (
          <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
            <div className="bg-white w-full rounded-t-2xl p-4 max-h-[70vh] flex flex-col">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold">Seleccionar producte</h3>
                <button onClick={() => setShowProductes(false)} className="text-gray-400 text-xl">×</button>
              </div>
              <input
                type="text"
                placeholder="Cercar..."
                value={filtreProducte}
                onChange={e => { setFiltreProducte(e.target.value); loadProductes(e.target.value); }}
                className="border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-green-500"
              />
              <div className="overflow-auto flex-1">
                {llistaProductes.map(p => (
                  <button key={p.id} onClick={() => afegirProducte(p)} className="w-full text-left px-3 py-2.5 border-b border-gray-100 hover:bg-green-50">
                    <p className="text-sm font-medium">{p.nom_comercial}</p>
                    <p className="text-xs text-gray-500">{p.materia_activa}</p>
                  </button>
                ))}
              </div>
              <button onClick={() => { setShowProductes(false); router.push('/productes?nou=1'); }} className="mt-3 text-sm text-green-700 font-medium text-center">
                + Crear nou producte
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="p-4 bg-white border-t border-gray-200 shrink-0">
        <button
          onClick={handleGuardar}
          disabled={saving}
          className="w-full bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-semibold rounded-xl py-3 transition-colors"
        >
          {saving ? 'Guardant...' : '✓ Guardar tractament'}
        </button>
      </div>
    </div>
  );
}

function Field({ label, type = 'text', value, onChange }: { label: string; type?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        step={type === 'number' ? 'any' : undefined}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
      />
    </div>
  );
}

export default function NouTractamentPage() {
  return (
    <Suspense>
      <NouTractamentForm />
    </Suspense>
  );
}
