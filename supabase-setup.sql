-- ================================================================
-- FitoApp — Setup Supabase
-- Executa aquest SQL a: Supabase Dashboard > SQL Editor
-- ================================================================

-- ── Taules ───────────────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS productes (
  id UUID PRIMARY KEY,
  nom_comercial TEXT NOT NULL,
  materia_activa TEXT NOT NULL DEFAULT '',
  tipus TEXT NOT NULL DEFAULT 'fitosanitari'
    CHECK (tipus IN ('fitosanitari','adob_foliar','altres')),
  num_registre TEXT,
  dosi_max_l_ha REAL,
  unitat TEXT NOT NULL DEFAULT 'L' CHECK (unitat IN ('L','Kg')),
  oficial BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producte_id UUID NOT NULL REFERENCES productes(id),
  quantitat_actual REAL NOT NULL DEFAULT 0,
  unitat TEXT NOT NULL DEFAULT 'L',
  data_ultima_actualitzacio TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(producte_id)
);

CREATE TABLE IF NOT EXISTS moviments_stock (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  producte_id UUID NOT NULL REFERENCES productes(id),
  tipus TEXT NOT NULL CHECK (tipus IN ('compra','us')),
  quantitat REAL NOT NULL,
  data TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tractament_id UUID,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS tractaments (
  id UUID PRIMARY KEY,
  data DATE NOT NULL,
  parceles_ids TEXT[] NOT NULL DEFAULT '{}',
  volum_caldo_l_ha REAL NOT NULL DEFAULT 0,
  cultiu_estat_fenologic TEXT,
  plaga_malaltia TEXT,
  condicions_meteo TEXT,
  maquina TEXT,
  observacions TEXT,
  aplicador TEXT,
  creat_per UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tractament_productes (
  id UUID PRIMARY KEY,
  tractament_id UUID NOT NULL REFERENCES tractaments(id) ON DELETE CASCADE,
  producte_id UUID NOT NULL REFERENCES productes(id),
  quantitat_l_ha REAL NOT NULL DEFAULT 0,
  quantitat_total REAL NOT NULL DEFAULT 0,
  unitat TEXT NOT NULL DEFAULT 'L'
);

-- ── Funcions RPC ─────────────────────────────────────────────────

-- Registrar compra i actualitzar stock
CREATE OR REPLACE FUNCTION registrar_compra(
  p_producte_id UUID,
  p_quantitat REAL,
  p_unitat TEXT,
  p_notes TEXT DEFAULT NULL
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO stock (producte_id, quantitat_actual, unitat, data_ultima_actualitzacio)
  VALUES (p_producte_id, p_quantitat, p_unitat, NOW())
  ON CONFLICT (producte_id)
  DO UPDATE SET
    quantitat_actual = stock.quantitat_actual + p_quantitat,
    data_ultima_actualitzacio = NOW();

  INSERT INTO moviments_stock (producte_id, tipus, quantitat, data, notes)
  VALUES (p_producte_id, 'compra', p_quantitat, NOW(), p_notes);
END;
$$;

-- Retirar stock quan s'aplica un tractament
CREATE OR REPLACE FUNCTION retirar_stock(
  p_producte_id UUID,
  p_quantitat REAL,
  p_tractament_id UUID
) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  UPDATE stock
  SET
    quantitat_actual = GREATEST(0, quantitat_actual - p_quantitat),
    data_ultima_actualitzacio = NOW()
  WHERE producte_id = p_producte_id;

  INSERT INTO moviments_stock (producte_id, tipus, quantitat, data, tractament_id)
  VALUES (p_producte_id, 'us', p_quantitat, NOW(), p_tractament_id);
END;
$$;

-- ── Row Level Security ────────────────────────────────────────────

ALTER TABLE productes ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE moviments_stock ENABLE ROW LEVEL SECURITY;
ALTER TABLE tractaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE tractament_productes ENABLE ROW LEVEL SECURITY;

-- Tots els usuaris autenticats poden llegir i escriure
CREATE POLICY "auth_all" ON productes FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON stock FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON moviments_stock FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON tractaments FOR ALL TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "auth_all" ON tractament_productes FOR ALL TO authenticated USING (true) WITH CHECK (true);
