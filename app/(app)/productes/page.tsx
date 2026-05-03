'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase';
import { Producte } from '@/lib/types';
import { v4 as uuidv4 } from 'uuid';

const TIPUS_LABELS: Record<string, string> = {
  fitosanitari: 'Fitosanitari',
  adob_foliar: 'Adob foliar',
  altres: 'Altres',
};
const TIPUS_COLORS: Record<string, string> = {
  fitosanitari: 'bg-green-100 text-green-800',
  adob_foliar: 'bg-blue-100 text-blue-800',
  altres: 'bg-purple-100 text-purple-800',
};

function ProductesContent() {
  const searchParams = useSearchParams();
  const [productes, setProductes] = useState<Producte[]>([]);
  const [cerca, setCerca] = useState('');
  const [loading, setLoading] = useState(true);
  const [showNou, setShowNou] = useState(searchParams.get('nou') === '1');

  // Formulari nou producte
  const [nomComercial, setNomComercial] = useState('');
  const [materiaActiva, setMateriaActiva] = useState('');
  const [tipus, setTipus] = useState<'fitosanitari' | 'adob_foliar' | 'altres'>('fitosanitari');
  const [numRegistre, setNumRegistre] = useState('');
  const [dosiMax, setDosiMax] = useState('');
  const [unitat, setUnitat] = useState<'L' | 'Kg'>('L');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => { loadProductes(); }, []);

  async function loadProductes(filtre?: string) {
    setLoading(true);
    const supabase = createClient();
    let q = supabase.from('productes').select('*').order('nom_comercial');
    if (filtre) q = q.or(`nom_comercial.ilike.%${filtre}%,materia_activa.ilike.%${filtre}%`);
    const { data } = await q;
    setProductes(data ?? []);
    setLoading(false);
  }

  async function handleGuardar() {
    if (!nomComercial.trim()) { setError('El nom comercial és obligatori'); return; }
    setSaving(true);
    const supabase = createClient();
    const { error: err } = await supabase.from('productes').insert({
      id: uuidv4(),
      nom_comercial: nomComercial.trim(),
      materia_activa: materiaActiva.trim(),
      tipus,
      num_registre: numRegistre.trim() || null,
      dosi_max_l_ha: dosiMax ? parseFloat(dosiMax) : null,
      unitat,
      oficial: false,
    });
    setSaving(false);
    if (err) { setError(err.message); return; }
    setShowNou(false);
    setNomComercial(''); setMateriaActiva(''); setNumRegistre(''); setDosiMax('');
    await loadProductes(cerca);
  }

  return (
    <div className="flex flex-col h-full">
      <div className="bg-green-700 text-white px-4 py-3 shrink-0 flex items-center justify-between">
        <div>
          <h1 className="font-bold">Productes</h1>
          <p className="text-xs text-green-200">{productes.length} producte{productes.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => setShowNou(true)}
          className="bg-white/20 hover:bg-white/30 text-white text-sm px-3 py-1.5 rounded-lg"
        >
          + Nou
        </button>
      </div>

      <div className="p-3 border-b border-gray-100 shrink-0">
        <input
          type="text"
          placeholder="Cercar per nom o matèria activa..."
          value={cerca}
          onChange={e => { setCerca(e.target.value); loadProductes(e.target.value); }}
          className="w-full border border-gray-300 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
        />
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-2">
        {loading && <p className="text-center text-gray-400 mt-8">Carregant...</p>}
        {!loading && productes.length === 0 && (
          <p className="text-center text-gray-400 mt-8">No s'han trobat productes</p>
        )}
        {productes.map(p => (
          <div key={p.id} className="bg-white rounded-xl border border-gray-100 p-3 flex items-start gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-start gap-2 flex-wrap">
                <p className="text-sm font-semibold">{p.nom_comercial}</p>
                <span className={`text-xs px-2 py-0.5 rounded-full ${TIPUS_COLORS[p.tipus] ?? 'bg-gray-100 text-gray-700'}`}>
                  {TIPUS_LABELS[p.tipus] ?? p.tipus}
                </span>
                {p.oficial && <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">✓ MAPA</span>}
              </div>
              {p.materia_activa && <p className="text-xs text-gray-500 mt-0.5">{p.materia_activa}</p>}
              <div className="flex gap-3 mt-1">
                {p.num_registre && <p className="text-xs text-gray-400">Reg. {p.num_registre}</p>}
                {p.dosi_max_l_ha && <p className="text-xs text-gray-400">Màx: {p.dosi_max_l_ha} {p.unitat}/ha</p>}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Modal nou producte */}
      {showNou && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[90vh] overflow-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Nou producte</h3>
              <button onClick={() => setShowNou(false)} className="text-gray-400 text-2xl leading-none">×</button>
            </div>

            {error && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2 mb-3">{error}</p>}

            <div className="space-y-3">
              <Field label="Nom comercial *" value={nomComercial} onChange={setNomComercial} />
              <Field label="Matèria activa" value={materiaActiva} onChange={setMateriaActiva} />
              <Field label="Nº registre MAPA" value={numRegistre} onChange={setNumRegistre} />

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Tipus</label>
                <div className="flex gap-2">
                  {(['fitosanitari', 'adob_foliar', 'altres'] as const).map(t => (
                    <button key={t} onClick={() => setTipus(t)}
                      className={`flex-1 text-xs py-2 rounded-lg border transition-colors ${tipus === t ? 'bg-green-700 text-white border-green-700' : 'border-gray-300 text-gray-600 hover:border-green-400'}`}>
                      {TIPUS_LABELS[t]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Unitat</label>
                <div className="flex gap-2">
                  {(['L', 'Kg'] as const).map(u => (
                    <button key={u} onClick={() => setUnitat(u)}
                      className={`flex-1 text-sm py-2 rounded-lg border transition-colors ${unitat === u ? 'bg-green-700 text-white border-green-700' : 'border-gray-300 text-gray-600'}`}>
                      {u === 'L' ? 'Litres (L)' : 'Quilos (Kg)'}
                    </button>
                  ))}
                </div>
              </div>

              <Field label={`Dosi màxima (${unitat}/ha)`} type="number" value={dosiMax} onChange={setDosiMax} />

              <button onClick={handleGuardar} disabled={saving}
                className="w-full bg-green-700 hover:bg-green-800 disabled:bg-green-400 text-white font-semibold rounded-xl py-3 transition-colors">
                {saving ? 'Guardant...' : '✓ Guardar producte'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, type = 'text', value, onChange }: { label: string; type?: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="block text-xs font-medium text-gray-600 mb-1">{label}</label>
      <input type={type} step={type === 'number' ? 'any' : undefined} value={value} onChange={e => onChange(e.target.value)}
        className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-500" />
    </div>
  );
}

export default function ProductesPage() {
  return <Suspense><ProductesContent /></Suspense>;
}
