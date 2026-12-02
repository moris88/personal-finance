import {
  aggiungiMesi,
  chiaveMese,
  elencaMesi,
  fineMese,
  inizioMese,
  parseISO,
  toISO,
} from './date';
import type { Occorrenza, Periodo, PresetPeriodo, TipoTransazione } from './types';

// Tutti i calcoli monetari sono fatti in centesimi interi per evitare errori di virgola mobile.
const inCentesimi = (euro: number): number => Math.round(euro * 100);
const inEuro = (centesimi: number): number => centesimi / 100;

export interface Totali {
  entrate: number;
  spese: number;
  saldo: number;
  /** Saldo / entrate, in percentuale (0 se non ci sono entrate). */
  tassoRisparmio: number;
  speseRicorrenti: number;
  /** Quota delle spese che deriva da regole ricorrenti, in percentuale. */
  incidenzaRicorrenti: number;
}

export function calcolaTotali(occorrenze: Occorrenza[]): Totali {
  let entrate = 0;
  let spese = 0;
  let ricorrenti = 0;
  for (const o of occorrenze) {
    const c = inCentesimi(o.importo);
    if (o.tipo === 'entrata') {
      entrate += c;
    } else {
      spese += c;
      if (o.ricorrente) ricorrenti += c;
    }
  }
  const saldo = entrate - spese;
  return {
    entrate: inEuro(entrate),
    spese: inEuro(spese),
    saldo: inEuro(saldo),
    tassoRisparmio: entrate > 0 ? (saldo / entrate) * 100 : 0,
    speseRicorrenti: inEuro(ricorrenti),
    incidenzaRicorrenti: spese > 0 ? (ricorrenti / spese) * 100 : 0,
  };
}

export interface PuntoMensile {
  /** Chiave "AAAA-MM". */
  mese: string;
  entrate: number;
  spese: number;
  saldo: number;
}

/** Serie mensile entrate/spese/saldo; i mesi senza movimenti compaiono a zero. */
export function serieMensile(occorrenze: Occorrenza[], periodo: Periodo): PuntoMensile[] {
  const mesi = new Map<string, { e: number; s: number }>();
  for (const mese of elencaMesi(periodo.da, periodo.a)) mesi.set(mese, { e: 0, s: 0 });
  for (const o of occorrenze) {
    const voce = mesi.get(chiaveMese(o.data));
    if (!voce) continue;
    if (o.tipo === 'entrata') voce.e += inCentesimi(o.importo);
    else voce.s += inCentesimi(o.importo);
  }
  return [...mesi.entries()].map(([mese, v]) => ({
    mese,
    entrate: inEuro(v.e),
    spese: inEuro(v.s),
    saldo: inEuro(v.e - v.s),
  }));
}

export interface VoceCategoria {
  categoriaId: string;
  totale: number;
  /** Percentuale sul totale del tipo considerato. */
  percentuale: number;
  conteggio: number;
}

/** Ripartizione per categoria (ordinata dal totale maggiore al minore). */
export function ripartizionePerCategoria(
  occorrenze: Occorrenza[],
  tipo: TipoTransazione,
): VoceCategoria[] {
  const gruppi = new Map<string, { c: number; n: number }>();
  let totale = 0;
  for (const o of occorrenze) {
    if (o.tipo !== tipo) continue;
    const c = inCentesimi(o.importo);
    totale += c;
    const g = gruppi.get(o.categoriaId) ?? { c: 0, n: 0 };
    g.c += c;
    g.n += 1;
    gruppi.set(o.categoriaId, g);
  }
  return [...gruppi.entries()]
    .map(([categoriaId, g]) => ({
      categoriaId,
      totale: inEuro(g.c),
      percentuale: totale > 0 ? (g.c / totale) * 100 : 0,
      conteggio: g.n,
    }))
    .sort((a, b) => b.totale - a.totale || a.categoriaId.localeCompare(b.categoriaId));
}

export function topCategorieSpesa(occorrenze: Occorrenza[], quante = 3): VoceCategoria[] {
  return ripartizionePerCategoria(occorrenze, 'spesa').slice(0, quante);
}

export function numeroMesi(periodo: Periodo): number {
  return Math.max(1, elencaMesi(periodo.da, periodo.a).length);
}

export interface Medie {
  mesi: number;
  mediaEntrate: number;
  mediaSpese: number;
  mediaSaldo: number;
}

/** Medie mensili sul numero di mesi del periodo (compresi quelli senza movimenti). */
export function mediaMensile(occorrenze: Occorrenza[], periodo: Periodo): Medie {
  const mesi = numeroMesi(periodo);
  let entrate = 0;
  let spese = 0;
  for (const o of occorrenze) {
    if (o.tipo === 'entrata') entrate += inCentesimi(o.importo);
    else spese += inCentesimi(o.importo);
  }
  return {
    mesi,
    mediaEntrate: Math.round(entrate / mesi) / 100,
    mediaSpese: Math.round(spese / mesi) / 100,
    mediaSaldo: Math.round((entrate - spese) / mesi) / 100,
  };
}

/** Converte un preset (o un intervallo personalizzato) in un periodo di date. */
export function risolviPeriodo(
  preset: PresetPeriodo,
  oggi: string,
  personalizzato?: Periodo,
): Periodo {
  const fineMeseCorrente = fineMese(oggi);
  const ultimiMesi = (n: number): Periodo => ({
    da: inizioMese(aggiungiMesi(inizioMese(oggi), -(n - 1))),
    a: fineMeseCorrente,
  });
  switch (preset) {
    case 'mese-corrente':
      return { da: inizioMese(oggi), a: fineMeseCorrente };
    case 'ultimi-3-mesi':
      return ultimiMesi(3);
    case 'ultimi-6-mesi':
      return ultimiMesi(6);
    case 'ultimi-12-mesi':
      return ultimiMesi(12);
    case 'anno-corrente': {
      const { anno } = parseISO(oggi);
      return { da: toISO(anno, 1, 1), a: toISO(anno, 12, 31) };
    }
    case 'personalizzato': {
      const p = personalizzato ?? { da: inizioMese(oggi), a: fineMeseCorrente };
      return p.da <= p.a ? p : { da: p.a, a: p.da };
    }
  }
}
