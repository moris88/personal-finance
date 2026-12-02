import { aggiungiGiorni, aggiungiMesi, differenzaGiorni, indiceMese } from './date';
import type { Occorrenza, Periodo, Transazione } from './types';

/**
 * Le transazioni ricorrenti sono salvate UNA sola volta (come "regola") nel file JSON.
 * Le singole occorrenze vengono calcolate al volo per il periodo richiesto: in questo modo
 * salvare il file non può mai generare duplicati.
 */
function dateOccorrenze(t: Transazione, periodo: Periodo): string[] {
  const r = t.ricorrenza;
  if (!r) {
    return t.data >= periodo.da && t.data <= periodo.a ? [t.data] : [];
  }

  const limite = r.dataFine && r.dataFine < periodo.a ? r.dataFine : periodo.a;
  if (t.data > limite) return [];
  const saltate = new Set(r.eccezioni ?? []);
  const date: string[] = [];

  if (r.frequenza === 'settimanale') {
    let corrente = t.data;
    if (corrente < periodo.da) {
      const salti = Math.ceil(differenzaGiorni(periodo.da, t.data) / 7);
      corrente = aggiungiGiorni(t.data, salti * 7);
    }
    for (; corrente <= limite; corrente = aggiungiGiorni(corrente, 7)) {
      if (!saltate.has(corrente)) date.push(corrente);
    }
    return date;
  }

  const passo = r.frequenza === 'mensile' ? 1 : 12;
  let k = Math.max(0, Math.floor((indiceMese(periodo.da) - indiceMese(t.data)) / passo));
  for (; ; k++) {
    const data = aggiungiMesi(t.data, k * passo);
    if (data > limite) break;
    if (data >= periodo.da && !saltate.has(data)) date.push(data);
  }
  return date;
}

/** Espande transazioni singole e ricorrenti nelle occorrenze comprese nel periodo. */
export function espandiOccorrenze(transazioni: Transazione[], periodo: Periodo): Occorrenza[] {
  if (periodo.da > periodo.a) return [];
  const risultato: Occorrenza[] = [];
  for (const t of transazioni) {
    for (const data of dateOccorrenze(t, periodo)) {
      risultato.push({
        transazioneId: t.id,
        tipo: t.tipo,
        importo: t.importo,
        categoriaId: t.categoriaId,
        data,
        descrizione: t.descrizione,
        ricorrente: t.ricorrenza !== undefined,
        frequenza: t.ricorrenza?.frequenza,
      });
    }
  }
  return risultato.sort(
    (a, b) =>
      a.data.localeCompare(b.data) ||
      a.descrizione.localeCompare(b.descrizione, 'it') ||
      a.transazioneId.localeCompare(b.transazioneId),
  );
}
