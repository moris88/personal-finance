import { creaArchivioVuoto, deserializzaArchivio, serializzaArchivio } from '@/domain/archivio';
import type { ApiPersonaleFinance } from '@/shared/ipc';

const CHIAVE = 'personale-finance:archivio';
const PERCORSO_BROWSER = 'Archivio del browser (localStorage)';
const SOLO_DESKTOP = 'Funzione disponibile solo nell’app desktop.';

/** Fallback per sviluppo nel browser (senza Electron): i dati restano nel localStorage. */
const apiBrowser: ApiPersonaleFinance = {
  desktop: false,
  async carica() {
    try {
      const testo = localStorage.getItem(CHIAVE);
      if (testo) {
        const esito = deserializzaArchivio(testo);
        if (esito.ok) {
          return { archivio: esito.archivio, percorso: PERCORSO_BROWSER, versioneApp: 'sviluppo' };
        }
      }
    } catch {
      // localStorage non disponibile
    }
    return { archivio: creaArchivioVuoto(), percorso: PERCORSO_BROWSER, versioneApp: 'sviluppo' };
  },
  async salva(archivio) {
    try {
      localStorage.setItem(CHIAVE, serializzaArchivio(archivio));
      return { ok: true };
    } catch (e) {
      return { ok: false, errore: e instanceof Error ? e.message : String(e) };
    }
  },
  async scegliCartella() {
    return { ok: false, errore: SOLO_DESKTOP };
  },
  async apriCartella() {},
  async esportaBackup(archivio) {
    const blob = new Blob([serializzaArchivio(archivio)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'personale-finance-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    return { ok: true, percorso: 'Download del browser' };
  },
  async importaJson() {
    return { ok: false, errore: SOLO_DESKTOP };
  },
};

export function ottieniApi(): ApiPersonaleFinance {
  return window.api ?? apiBrowser;
}
