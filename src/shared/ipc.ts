import type { Archivio } from '../domain/types';

/** Nomi dei canali IPC condivisi tra processo main, preload e renderer. */
export const CANALI = {
  carica: 'archivio:carica',
  salva: 'archivio:salva',
  scegliCartella: 'archivio:scegli-cartella',
  apriCartella: 'archivio:apri-cartella',
  esportaBackup: 'archivio:esporta-backup',
  importaJson: 'archivio:importa-json',
} as const;

export interface InfoCaricamento {
  archivio: Archivio;
  percorso: string;
  avviso?: string;
  /** Versione dell'app (dal tag della release). */
  versioneApp: string;
}

export type EsitoSalvataggio = { ok: true } | { ok: false; errore: string };

export type EsitoCambio =
  | { ok: true; archivio: Archivio; percorso: string; messaggio: string }
  | { ok: false; annullato?: boolean; errore?: string };

export type EsitoEsportazione =
  | { ok: true; percorso: string }
  | { ok: false; annullato?: boolean; errore?: string };

/** API esposta dal preload su `window.api`. */
export interface ApiPersonaleFinance {
  /** true se i dati sono salvati su file locale tramite Electron. */
  readonly desktop: boolean;
  carica(): Promise<InfoCaricamento>;
  salva(archivio: Archivio): Promise<EsitoSalvataggio>;
  scegliCartella(archivioCorrente: Archivio): Promise<EsitoCambio>;
  apriCartella(): Promise<void>;
  esportaBackup(archivioCorrente: Archivio): Promise<EsitoEsportazione>;
  importaJson(): Promise<EsitoCambio>;
}

declare global {
  interface Window {
    api?: ApiPersonaleFinance;
  }
}
