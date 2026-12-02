import { randomBytes } from 'node:crypto';
import type { FileHandle } from 'node:fs/promises';
import { copyFile, mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import {
  creaArchivioVuoto,
  deserializzaArchivio,
  type RisultatoValidazione,
  serializzaArchivio,
  validaArchivio,
} from '../src/domain/archivio';
import { configSchema } from '../src/domain/schema';
import type { Archivio } from '../src/domain/types';

export const NOME_FILE_DATI = 'personale-finance.json';
export const NOME_FILE_CONFIG = 'config.json';

export class ErroreValidazione extends Error {
  constructor(public readonly errori: string[]) {
    super(`Dati non validi: ${errori.slice(0, 3).join('; ')}`);
    this.name = 'ErroreValidazione';
  }
}

function codiceErrore(errore: unknown): string | undefined {
  return typeof errore === 'object' && errore !== null && 'code' in errore
    ? String((errore as { code: unknown }).code)
    : undefined;
}

const attendi = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function rinominaConRetry(da: string, a: string): Promise<void> {
  for (let tentativo = 1; ; tentativo++) {
    try {
      await rename(da, a);
      return;
    } catch (errore) {
      const transitorio = ['EPERM', 'EBUSY', 'EACCES'].includes(codiceErrore(errore) ?? '');
      if (!transitorio || tentativo >= 4) throw errore;
      await attendi(50 * tentativo); // antivirus/indicizzatori su Windows possono bloccare brevemente
    }
  }
}

/** Scrittura atomica: file temporaneo nella stessa cartella + fsync + rename. */
export async function scriviFileAtomico(filePath: string, contenuto: string): Promise<void> {
  await mkdir(path.dirname(filePath), { recursive: true });
  // nome univoco: più scritture simultanee sullo stesso file non devono condividere il temporaneo
  const temporaneo = `${filePath}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  let handle: FileHandle | undefined;
  try {
    handle = await open(temporaneo, 'w');
    await handle.writeFile(contenuto, 'utf8');
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rinominaConRetry(temporaneo, filePath);
  } catch (errore) {
    await handle?.close().catch(() => undefined);
    await unlink(temporaneo).catch(() => undefined);
    throw errore;
  }
}

/** Legge e valida un file JSON esterno (import, file esistente in una nuova cartella...). */
export async function leggiArchivioDaFile(filePath: string): Promise<RisultatoValidazione> {
  let testo: string;
  try {
    testo = await readFile(filePath, 'utf8');
  } catch (errore) {
    const dettaglio = errore instanceof Error ? errore.message : String(errore);
    return { ok: false, errori: [`Impossibile leggere il file: ${dettaglio}`] };
  }
  return deserializzaArchivio(testo);
}

/**
 * Valida e salva l'archivio. Se il file esistente è valido ne conserva una copia in `.bak`
 * prima di sostituirlo.
 */
export async function salvaArchivio(filePath: string, archivio: Archivio): Promise<void> {
  const esito = validaArchivio(archivio);
  if (!esito.ok) throw new ErroreValidazione(esito.errori);
  try {
    const esistente = await readFile(filePath, 'utf8');
    if (deserializzaArchivio(esistente).ok) await copyFile(filePath, `${filePath}.bak`);
  } catch {
    // nessun file precedente da salvaguardare
  }
  await scriviFileAtomico(filePath, serializzaArchivio(esito.archivio));
}

export interface EsitoCaricamento {
  archivio: Archivio;
  creato: boolean;
  ripristinatoDaBackup: boolean;
  avviso?: string;
}

/**
 * Carica l'archivio. Se il file manca ne crea uno nuovo; se è corrotto lo rinomina
 * (`.corrotto-<data>`) e ripristina dal backup `.bak`, oppure riparte da un archivio vuoto.
 */
export async function caricaArchivio(filePath: string): Promise<EsitoCaricamento> {
  let testo: string;
  try {
    testo = await readFile(filePath, 'utf8');
  } catch (errore) {
    if (codiceErrore(errore) !== 'ENOENT') throw errore;
    const nuovo = creaArchivioVuoto();
    await salvaArchivio(filePath, nuovo);
    return { archivio: nuovo, creato: true, ripristinatoDaBackup: false };
  }

  const esito = deserializzaArchivio(testo);
  if (esito.ok) return { archivio: esito.archivio, creato: false, ripristinatoDaBackup: false };

  const marca = new Date().toISOString().replace(/[:.]/g, '-');
  const copiaCorrotta = `${filePath}.corrotto-${marca}`;
  await rename(filePath, copiaCorrotta);
  const nomeCopia = path.basename(copiaCorrotta);

  const backup = await leggiArchivioDaFile(`${filePath}.bak`);
  if (backup.ok) {
    await scriviFileAtomico(filePath, serializzaArchivio(backup.archivio));
    return {
      archivio: backup.archivio,
      creato: false,
      ripristinatoDaBackup: true,
      avviso: `Il file dati era danneggiato ed è stato ripristinato dall'ultimo backup. Copia del file danneggiato: ${nomeCopia}`,
    };
  }

  const nuovo = creaArchivioVuoto();
  await scriviFileAtomico(filePath, serializzaArchivio(nuovo));
  return {
    archivio: nuovo,
    creato: true,
    ripristinatoDaBackup: false,
    avviso: `Il file dati era danneggiato e non è stato trovato un backup valido: è stato creato un archivio vuoto. Copia del file danneggiato: ${nomeCopia}`,
  };
}

// ---- Configurazione (solo il percorso del file dati, in app.getPath('userData')) ----

export interface ConfigApp {
  percorsoFile?: string;
}

export async function leggiConfig(cartellaConfig: string): Promise<ConfigApp> {
  try {
    const testo = await readFile(path.join(cartellaConfig, NOME_FILE_CONFIG), 'utf8');
    const esito = configSchema.safeParse(JSON.parse(testo));
    return esito.success ? esito.data : {};
  } catch {
    return {};
  }
}

export async function scriviConfig(cartellaConfig: string, config: ConfigApp): Promise<void> {
  await scriviFileAtomico(
    path.join(cartellaConfig, NOME_FILE_CONFIG),
    `${JSON.stringify(config, null, 2)}\n`,
  );
}
