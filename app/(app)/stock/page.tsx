'use client';

import { useState, useEffect, useCallback } from 'react';
import { createClient } from '@/lib/supabase';
import { StockItem, MovimentStock, Producte } from '@/lib/types';
import { format } from 'date-fns';
import { ca } from 'date-fns/locale';
import { v4 as uuidv4 } from 'uuid';

export default function StockPage() {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCompra, setShowCompra] = useState(false);
  const [productes, setProductes] = useState<Producte[]>([]);
  const [producteSelec, setProducteSelec] = useState<Producte | null>(null);
  const [quantitat, setQuantitat] = useState('');
  const [notes, setNotes] = useState('');
  const [filtreProducte, setFiltreProducte] = useState('');
  const [saving, setSaving] = useState(false);
  const [movimentsProducte, setMovimentsProducte] = useState<{ item: StockItem; moviments: MovimentStock[] } | null>(null);

  useEffect(() => { loadStock(); }, []);

  async function loadStock() {
    setLoading(true);
    const supabase = createClient();
    const { data } = await supabase
      .from('stock')
      .select('*, producte:productes(*)')
      .order('producte(nom_comercial)');
    setStock(data ?? []);
    setLoading(false);
  }

  async function loadProductes(filtre?: string) {
    const supabase = createClient();
    let q = supabase.from('productes').select('*').order('nom_comercial');
    if (filtre) q = q.ilike('nom_comercial', `%${filtre}%`);
    const { data } = await q;
    setProductes(data ?? []);
  }

  async function handleCompra() {
    if (!producteSelec || !quantitat || isNaN(parseFloat(quantitat))) return;
    setSaving(true);
    const supabase = createClient();
    await supabase.rpc('registrar_compra', {
      p_producte_id: producteSelec.id,
      p_quantitat: parseFloat(quantitat),
      p_unitat: producteSelec.unitat,
      p_notes: notes || null,
    });
    setSaving(false);
    setShowCompra(false);
    setProducteSelec(null);
    setQuantitat('');
    setNotes('');
    await loadStock();
  }

  async function handleVeureMoviments(item: StockItem) {
    const supabase = createClient();
    const { data } = await supabase
      .from('moviments_stock')
      .select('*, producte:productes(nom_comercial)')
      .eq('producte_id', item.producte_id)
      .order('data', { ascending: false })
      .limit(30);
    setMovimentsProducte({ item, moviments: data ?? [] });
  }

  if (loading) return <div className="flex items-center justify-center h-full text-gray-400">Carregant...</div>;

  return (
    <div className="flex flex-col h-full">
      <div className="bg-green-700 text-white px-4 py-3 shrink-0 flex items-center justify-between">
        <div>
          <h1 className="font-bold">Stock fitosanitaris</h1>
          <p className="text-xs text-green-200">{stock.length} producte{stock.length !== 1 ? 's' : ''} en stock</p>
        </div>
        <button
          onClick={() => { loadProductes(); setShowCompra(true); }}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-1.5 rounded-lg transition-colors"
        >
          + Compra
        </button>
      </div>

      <div className="flex-1 overflow-auto p-4 space-y-3">
        {stock.length === 0 && (
          <div className="text-center text-gray-400 mt-16">
            <div className="text-4xl mb-3">📦</div>
            <p>No hi ha productes en stock</p>
            <p className="text-sm mt-1">Registra una compra per afegir stock</p>
          </div>
        )}

        {stock.map(item => {
          const nivelBaix = item.quantitat_actual < 5;
          return (
            <div key={item.id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <p className="font-semibold text-sm">{item.producte?.nom_comercial}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{item.producte?.materia_activa}</p>
                  {nivelBaix && (
                    <span className="inline-block mt-1.5 text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded-full">⚠️ Stock baix</span>
                  )}
                </div>
                <div className="text-right">
                  <p className={`text-2xl font-bold ${nivelBaix ? 'text-red-600' : 'text-green-700'}`}>
                    {item.quantitat_actual.toFixed(1)}
                  </p>
                  <p className="text-xs text-gray-400">{item.unitat}</p>
                </div>
              </div>
              <button
                onClick={() => handleVeureMoviments(item)}
                className="mt-3 text-xs text-green-700 hover:text-green-900 font-medium"
              >
                Veure moviments →
              </button>
            </div>
          );
        })}
      </div>

      {/* Modal compra */}
      {showCompra && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold text-base">Registrar compra</h3>
              <button onClick={() => { setShowCompra(false); setProducteSelec(null); }} className="text-gray-400 text-2xl leading-none">×</button>
            </div>

            {!producteSelec ? (
              <>
                <input
                  type="text"
                  placeholder="Cercar producte..."
                  value={filtreProducte}
                  onChange={e => { setFiltreProducte(e.target.value); loadProductes(e.target.value); }}
                  className="border border-gray-300 rounded-lg px-3 py-2 text-sm mb-3"
                />
                <div className="overflow-auto flex-1">
                  {productes.map(p => (
                    <button key={p.id} onClick={() => setProducteSelec(p)} className="w-full text-left px-3 py-3 border-b border-gray-100 hover:bg-green-50">
                      <p className="text-sm font-medium">{p.nom_comercial}</p>
                      <p className="text-xs text-gray-500">{p.materia_activa}</p>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="bg-green-50 rounded-xl px-3 py-2 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold text-green-800">{producteSelec.nom_comercial}</p>
                    <p className="text-xs text-green-600">{producteSelec.materia_activa}</p>
                  </div>
                  <button onClick={() => setProducteSelec(null)} className="text-gray-400 hover:text-red-500">×</button>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Quantitat ({producteSelec.unitat})</label>
                  <input type="number" step="any" value={quantitat} onChange={e => setQuantitat(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Notes (opcional)</label>
                  <input type="text" value={notes} onChange={e => setNotes(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm" />
                </div>
                <button onClick={handleCompra} disabled={saving}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold rounded-xl py-3 transition-colors">
                  {saving ? 'Guardant...' : '✓ Registrar compra'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal moviments */}
      {movimentsProducte && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-end">
          <div className="bg-white w-full rounded-t-2xl p-4 max-h-[70vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold">{movimentsProducte.item.producte?.nom_comercial}</h3>
                <p className="text-xs text-gray-500">Historial de moviments</p>
              </div>
              <button onClick={() => setMovimentsProducte(null)} className="text-gray-400 text-2xl leading-none">×</button>
            </div>
            <div className="overflow-auto flex-1">
              {movimentsProducte.moviments.map(m => (
                <div key={m.id} className="flex items-center justify-between py-3 border-b border-gray-100">
                  <div>
                    <p className={`text-sm font-semibold ${m.tipus === 'compra' ? 'text-green-700' : 'text-red-600'}`}>
                      {m.tipus === 'compra' ? '▲ Compra' : '▼ Ús tractament'}
                    </p>
                    <p className="text-xs text-gray-400">
                      {format(new Date(m.data), "d MMM yyyy HH:mm", { locale: ca })}
                    </p>
                    {m.notes && <p className="text-xs text-gray-500">{m.notes}</p>}
                  </div>
                  <p className={`font-bold ${m.tipus === 'compra' ? 'text-green-700' : 'text-red-600'}`}>
                    {m.tipus === 'compra' ? '+' : '-'}{m.quantitat}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
