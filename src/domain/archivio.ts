import { CATEGORIE_PREDEFINITE } from './categorie';
import { archivioSchema } from './schema';
import type { Archivio } from './types';

export const VERSIONE_ARCHIVIO = 1;

export function creaArchivioVuoto(adesso: Date = new Date()): Archivio {
  return {
    versione: VERSIONE_ARCHIVIO,
    categorie: CATEGORIE_PREDEFINITE.map((c) => ({ ...c })),
    transazioni: [],
    portafogli: [],
    preferenze: { tema: 'sistema', valuta: 'EUR' },
    aggiornatoIl: adesso.toISOString(),
  };
}

export type RisultatoValidazione =
  | { ok: true; archivio: Archivio }
  | { ok: false; errori: string[] };

/** Valida un oggetto qualsiasi rispetto allo schema dell'archivio. */
export function validaArchivio(dati: unknown): RisultatoValidazione {
  if (typeof dati === 'object' && dati !== null && 'versione' in dati) {
    const versione = (dati as { versione: unknown }).versione;
    if (versione !== VERSIONE_ARCHIVIO) {
      return {
        ok: false,
        errori: [
          `Versione del file non supportata: ${String(versione)} (attesa ${VERSIONE_ARCHIVIO})`,
        ],
      };
    }
  }
  const esito = archivioSchema.safeParse(dati);
  if (esito.success) return { ok: true, archivio: esito.data };
  return {
    ok: false,
    errori: esito.error.issues.map((issue) => {
      const percorso = issue.path.join('.');
      return percorso ? `${percorso}: ${issue.message}` : issue.message;
    }),
  };
}

export function serializzaArchivio(archivio: Archivio): string {
  return `${JSON.stringify(archivio, null, 2)}\n`;
}

/** Legge e valida il testo di un file JSON. Non lancia mai eccezioni. */
export function deserializzaArchivio(testo: string): RisultatoValidazione {
  let dati: unknown;
  try {
    dati = JSON.parse(testo.replace(/^﻿/, ''));
  } catch (errore) {
    const dettaglio = errore instanceof Error ? errore.message : String(errore);
    return { ok: false, errori: [`File JSON non valido: ${dettaglio}`] };
  }
  return validaArchivio(dati);
}
