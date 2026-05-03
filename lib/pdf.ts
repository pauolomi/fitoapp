import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Tractament, TractamentProducte, ParcelaGeoFeature } from './types';
import { format } from 'date-fns';
import { ca } from 'date-fns/locale';

interface QuadernItem {
  tractament: Tractament;
  productes: TractamentProducte[];
  parceles: ParcelaGeoFeature[];
}

export function generarQuadernPDF(
  items: QuadernItem[],
  opcions: { aplicador?: string; carnet?: string; dataInici: string; dataFi: string }
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const verd = [46, 125, 50] as [number, number, number];
  const grisClar = [245, 245, 245] as [number, number, number];

  doc.setFontSize(18);
  doc.setTextColor(...verd);
  doc.text('QUADERN DE CAMP — TRACTAMENTS FITOSANITARIS', 105, 18, { align: 'center' });

  doc.setFontSize(10);
  doc.setTextColor(100, 100, 100);
  const subtitol = [
    `Període: ${opcions.dataInici} — ${opcions.dataFi}`,
    opcions.aplicador ? `Aplicador: ${opcions.aplicador}` : '',
    opcions.carnet ? `Carnet fitosanitari: ${opcions.carnet}` : '',
  ].filter(Boolean).join('   |   ');
  doc.text(subtitol, 105, 26, { align: 'center' });

  let y = 35;

  for (const item of items) {
    const { tractament: t, productes, parceles } = item;
    if (y > 230) { doc.addPage(); y = 15; }

    const dataStr = format(new Date(t.data), 'dd/MM/yyyy', { locale: ca });
    const superficieTotal = parceles.reduce((s, p) => s + p.superficie_ha, 0);

    doc.setFontSize(11);
    doc.setTextColor(...verd);
    doc.text(`Tractament del ${dataStr}`, 14, y);
    y += 5;

    // Info general
    autoTable(doc, {
      startY: y,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: verd, textColor: 255 },
      columnStyles: { 0: { fontStyle: 'bold', cellWidth: 38, fillColor: grisClar }, 2: { fontStyle: 'bold', cellWidth: 38, fillColor: grisClar } },
      body: [
        ['Parcel·les', parceles.map(p => p.nom).join(', '), 'Superfície total', `${superficieTotal.toFixed(4)} ha`],
        ['Vol. caldo', `${t.volum_caldo_l_ha} L/ha`, 'Cultiu / Estat fenol.', t.cultiu_estat_fenologic ?? '-'],
        ['Plaga / Malaltia', t.plaga_malaltia ?? '-', 'Condicions meteo', t.condicions_meteo ?? '-'],
        ['Màquina', t.maquina ?? '-', 'Aplicador', t.aplicador ?? opcions.aplicador ?? '-'],
        ...(t.observacions ? [['Observacions', t.observacions, '', '']] : []),
      ],
    });

    y = (doc as any).lastAutoTable.finalY + 3;

    // Productes
    autoTable(doc, {
      startY: y,
      theme: 'striped',
      styles: { fontSize: 8, cellPadding: 1.5 },
      headStyles: { fillColor: [21, 101, 192], textColor: 255 },
      head: [['Producte', 'Nº Registre', 'Matèria activa', 'Dosi/ha', 'Total aplicat']],
      body: productes.map(tp => [
        tp.producte?.nom_comercial ?? '',
        tp.producte?.num_registre ?? '-',
        tp.producte?.materia_activa ?? '',
        `${tp.quantitat_l_ha} ${tp.unitat}/ha`,
        `${tp.quantitat_total} ${tp.unitat}`,
      ]),
    });

    y = (doc as any).lastAutoTable.finalY + 8;
  }

  // Peu de pàgina
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFontSize(7);
    doc.setTextColor(150, 150, 150);
    doc.text(
      `Generat amb FitoApp el ${format(new Date(), 'dd/MM/yyyy HH:mm')} — Pàgina ${i} de ${totalPages}`,
      105, 290, { align: 'center' }
    );
  }

  doc.save(`quadern-camp-${opcions.dataInici}-${opcions.dataFi}.pdf`);
}
