import type { Valuta } from './types';

const cache = new Map<string, Intl.NumberFormat>();

function formatter(chiave: string, opzioni: Intl.NumberFormatOptions): Intl.NumberFormat {
  let f = cache.get(chiave);
  if (!f) {
    f = new Intl.NumberFormat('it-IT', opzioni);
    cache.set(chiave, f);
  }
  return f;
}

/** Importo in stile italiano, es. "1.234,56 €" (separatore migliaia sempre presente). */
export function formatValuta(importo: number, valuta: Valuta = 'EUR'): string {
  return formatter(`v:${valuta}`, {
    style: 'currency',
    currency: valuta,
    useGrouping: 'always',
  }).format(importo);
}

export function formatNumero(valore: number, decimali = 2): string {
  return formatter(`n:${decimali}`, {
    minimumFractionDigits: decimali,
    maximumFractionDigits: decimali,
    useGrouping: 'always',
  }).format(valore);
}

export function formatPercentuale(valore: number, decimali = 1): string {
  return `${formatNumero(valore, decimali)}%`;
}

/**
 * Interpreta un importo digitato dall'utente in stile italiano ("1.234,56", "12,5", "12").
 * Accetta anche il punto come separatore decimale quando è chiaramente tale ("12.5").
 * Restituisce null se il testo non è un importo valido.
 */
export function parseImporto(testo: string): number | null {
  let s = testo.replace(/[\s€$£]/g, '').replace(/ /g, '');
  if (s === '') return null;
  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+\.\d{1,2}$/.test(s)) {
    // "12.5" / "12.50": punto decimale
  } else {
    s = s.replace(/\./g, '');
  }
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const numero = Number(s);
  return Number.isFinite(numero) ? Math.round(numero * 100) / 100 : null;
}
