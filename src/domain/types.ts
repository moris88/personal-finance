import type { z } from 'zod';
import type {
  archivioSchema,
  categoriaSchema,
  frequenzaSchema,
  movimentoSchema,
  portafoglioSchema,
  preferenzeSchema,
  ricorrenzaSchema,
  temaSchema,
  tipoMovimentoSchema,
  tipoSchema,
  transazioneSchema,
  valutaSchema,
} from './schema';

export type TipoTransazione = z.infer<typeof tipoSchema>;
export type Frequenza = z.infer<typeof frequenzaSchema>;
export type Tema = z.infer<typeof temaSchema>;
export type Valuta = z.infer<typeof valutaSchema>;
export type Categoria = z.infer<typeof categoriaSchema>;
export type Ricorrenza = z.infer<typeof ricorrenzaSchema>;
export type Transazione = z.infer<typeof transazioneSchema>;
export type TipoMovimento = z.infer<typeof tipoMovimentoSchema>;
export type Movimento = z.infer<typeof movimentoSchema>;
export type Portafoglio = z.infer<typeof portafoglioSchema>;
export type Preferenze = z.infer<typeof preferenzeSchema>;
export type Archivio = z.infer<typeof archivioSchema>;

/** Singola occorrenza calcolata (mai salvata su disco). */
export interface Occorrenza {
  transazioneId: string;
  tipo: TipoTransazione;
  importo: number;
  categoriaId: string;
  data: string;
  descrizione: string;
  ricorrente: boolean;
  frequenza?: Frequenza;
}

/** Intervallo di date ISO, estremi inclusi. */
export interface Periodo {
  da: string;
  a: string;
}

export type PresetPeriodo =
  | 'mese-corrente'
  | 'ultimi-3-mesi'
  | 'ultimi-6-mesi'
  | 'ultimi-12-mesi'
  | 'anno-corrente'
  | 'personalizzato';

export const ETICHETTE_FREQUENZA: Record<Frequenza, string> = {
  settimanale: 'Settimanale',
  mensile: 'Mensile',
  annuale: 'Annuale',
};
