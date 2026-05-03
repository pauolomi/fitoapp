export interface Parcela {
  id: string;           // uid: idPanel|PARCELA_1
  nom: string;          // PARCELA_1 (ex: "CONFERENCE VELLA")
  poligon: number;
  parcela_num: number;
  recinte: number;
  superficie_ha: number;
}

export interface Producte {
  id: string;
  nom_comercial: string;
  materia_activa: string;
  tipus: 'fitosanitari' | 'adob_foliar' | 'altres';
  num_registre?: string;
  dosi_max_l_ha?: number;
  unitat: 'L' | 'Kg';
  oficial: boolean;
}

export interface StockItem {
  id: string;
  producte_id: string;
  producte?: Producte;
  quantitat_actual: number;
  unitat: 'L' | 'Kg';
  data_ultima_actualitzacio: string;
}

export interface MovimentStock {
  id: string;
  producte_id: string;
  producte?: Producte;
  tipus: 'compra' | 'us';
  quantitat: number;
  data: string;
  tractament_id?: string;
  notes?: string;
}

export interface Tractament {
  id: string;
  data: string;
  parceles_ids: string[];
  volum_caldo_l_ha: number;
  cultiu_estat_fenologic?: string;
  plaga_malaltia?: string;
  condicions_meteo?: string;
  maquina?: string;
  observacions?: string;
  aplicador?: string;
  creat_per?: string;
}

export interface TractamentProducte {
  id: string;
  tractament_id: string;
  producte_id: string;
  producte?: Producte;
  quantitat_l_ha: number;
  quantitat_total: number;
  unitat: 'L' | 'Kg';
}

export interface ParcelaGeoFeature {
  uid: string;
  nom: string;
  superficie_ha: number;
  coordinates: [number, number][];
}
