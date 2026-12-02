// Utilità per date in formato ISO "AAAA-MM-GG". Tutti i calcoli usano UTC per evitare
// problemi di fuso orario e ora legale.

const RE_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

const MESI_LUNGHI = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];
const MESI_BREVI = [
  'gen',
  'feb',
  'mar',
  'apr',
  'mag',
  'giu',
  'lug',
  'ago',
  'set',
  'ott',
  'nov',
  'dic',
];

export interface DataParti {
  anno: number;
  mese: number; // 1-12
  giorno: number;
}

const pad2 = (n: number): string => String(n).padStart(2, '0');

export function giorniNelMese(anno: number, mese: number): number {
  return new Date(Date.UTC(anno, mese, 0)).getUTCDate();
}

export function isDataISOValida(valore: string): boolean {
  const m = RE_ISO.exec(valore);
  if (!m) return false;
  const anno = Number(m[1]);
  const mese = Number(m[2]);
  const giorno = Number(m[3]);
  return mese >= 1 && mese <= 12 && giorno >= 1 && giorno <= giorniNelMese(anno, mese);
}

export function parseISO(valore: string): DataParti {
  const m = RE_ISO.exec(valore);
  if (!m || !isDataISOValida(valore)) throw new Error(`Data non valida: ${valore}`);
  return { anno: Number(m[1]), mese: Number(m[2]), giorno: Number(m[3]) };
}

export function toISO(anno: number, mese: number, giorno: number): string {
  return `${String(anno).padStart(4, '0')}-${pad2(mese)}-${pad2(giorno)}`;
}

function utc(valore: string): number {
  const { anno, mese, giorno } = parseISO(valore);
  return Date.UTC(anno, mese - 1, giorno);
}

export function aggiungiGiorni(valore: string, giorni: number): string {
  const d = new Date(utc(valore) + giorni * 86_400_000);
  return toISO(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Differenza in giorni a - b. */
export function differenzaGiorni(a: string, b: string): number {
  return Math.round((utc(a) - utc(b)) / 86_400_000);
}

/**
 * Aggiunge `mesi` mesi mantenendo il giorno originale, ridotto all'ultimo giorno del mese
 * se non esiste (es. 31 gennaio + 1 mese = 28/29 febbraio). Calcolato sempre dalla data di
 * partenza, quindi 31/01 + 2 mesi = 31/03 e non 28/03.
 */
export function aggiungiMesi(valore: string, mesi: number): string {
  const { anno, mese, giorno } = parseISO(valore);
  const totale = anno * 12 + (mese - 1) + mesi;
  const nuovoAnno = Math.floor(totale / 12);
  const nuovoMese = (totale % 12) + 1;
  return toISO(nuovoAnno, nuovoMese, Math.min(giorno, giorniNelMese(nuovoAnno, nuovoMese)));
}

/** Indice progressivo del mese (anno * 12 + mese0), utile per confronti tra mesi. */
export function indiceMese(valore: string): number {
  const { anno, mese } = parseISO(valore);
  return anno * 12 + (mese - 1);
}

export function inizioMese(valore: string): string {
  const { anno, mese } = parseISO(valore);
  return toISO(anno, mese, 1);
}

export function fineMese(valore: string): string {
  const { anno, mese } = parseISO(valore);
  return toISO(anno, mese, giorniNelMese(anno, mese));
}

/** "AAAA-MM" di una data ISO. */
export function chiaveMese(valore: string): string {
  return valore.slice(0, 7);
}

/** Elenco delle chiavi "AAAA-MM" comprese tra due date (estremi inclusi). */
export function elencaMesi(da: string, a: string): string[] {
  const risultato: string[] = [];
  const fine = indiceMese(a);
  for (let i = indiceMese(da); i <= fine; i++) {
    risultato.push(`${String(Math.floor(i / 12)).padStart(4, '0')}-${pad2((i % 12) + 1)}`);
  }
  return risultato;
}

/** Data odierna (fuso locale) in formato ISO. */
export function oggiISO(adesso: Date = new Date()): string {
  return toISO(adesso.getFullYear(), adesso.getMonth() + 1, adesso.getDate());
}

export function formatDataIT(valore: string): string {
  const { anno, mese, giorno } = parseISO(valore);
  return `${pad2(giorno)}/${pad2(mese)}/${anno}`;
}

/** Etichetta di un mese "AAAA-MM": "gennaio 2026" (lungo) oppure "gen 26" (breve). */
export function nomeMese(chiave: string, stile: 'lungo' | 'breve' = 'lungo'): string {
  const anno = Number(chiave.slice(0, 4));
  const indice = Number(chiave.slice(5, 7)) - 1;
  if (stile === 'breve') return `${MESI_BREVI[indice] ?? '?'} ${String(anno).slice(2)}`;
  return `${MESI_LUNGHI[indice] ?? '?'} ${anno}`;
}
