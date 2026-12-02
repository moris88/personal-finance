import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { creaArchivioVuoto, serializzaArchivio } from '../src/domain/archivio';
import type { Archivio } from '../src/domain/types';
import {
  caricaArchivio,
  ErroreValidazione,
  leggiArchivioDaFile,
  leggiConfig,
  NOME_FILE_DATI,
  salvaArchivio,
  scriviConfig,
  scriviFileAtomico,
} from './storage';

let cartella: string;
let file: string;

beforeEach(async () => {
  cartella = await mkdtemp(path.join(os.tmpdir(), 'pf-test-'));
  file = path.join(cartella, 'dati', NOME_FILE_DATI);
});

afterEach(async () => {
  await rm(cartella, { recursive: true, force: true });
});

const archivioConSpesa = (importo: number): Archivio => ({
  ...creaArchivioVuoto(),
  transazioni: [
    {
      id: 't1',
      tipo: 'spesa',
      importo,
      categoriaId: 'sp-altro',
      data: '2026-01-10',
      descrizione: 'Prova',
    },
  ],
});

const importoDi = (esito: Awaited<ReturnType<typeof leggiArchivioDaFile>>) =>
  esito.ok ? esito.archivio.transazioni[0]?.importo : undefined;

describe('scrittura atomica', () => {
  it('crea le cartelle mancanti e non lascia file temporanei', async () => {
    await scriviFileAtomico(file, 'ciao');
    expect(await readFile(file, 'utf8')).toBe('ciao');
    const elenco = await readdir(path.dirname(file));
    expect(elenco.filter((n) => n.endsWith('.tmp'))).toEqual([]);
  });
});

describe('scritture concorrenti', () => {
  it('più scritture simultanee sullo stesso file non si ostacolano', async () => {
    await Promise.all(Array.from({ length: 25 }, (_, i) => scriviFileAtomico(file, `v${i}`)));
    expect(await readFile(file, 'utf8')).toMatch(/^v\d+$/);
    const elenco = await readdir(path.dirname(file));
    expect(elenco.filter((n) => n.endsWith('.tmp'))).toEqual([]);
  });

  it('due caricamenti simultanei con file mancante riescono entrambi', async () => {
    const [a, b] = await Promise.all([caricaArchivio(file), caricaArchivio(file)]);
    expect(a.archivio.categorie.length).toBeGreaterThan(0);
    expect(b.archivio.categorie.length).toBeGreaterThan(0);
    expect((await leggiArchivioDaFile(file)).ok).toBe(true);
  });

  it('due scritture simultanee della configurazione riescono', async () => {
    await Promise.all([
      scriviConfig(cartella, { percorsoFile: '/a/dati.json' }),
      scriviConfig(cartella, { percorsoFile: '/a/dati.json' }),
    ]);
    expect(await leggiConfig(cartella)).toEqual({ percorsoFile: '/a/dati.json' });
  });
});

describe('caricamento', () => {
  it('crea un archivio predefinito se il file non esiste', async () => {
    const esito = await caricaArchivio(file);
    expect(esito.creato).toBe(true);
    expect(esito.archivio.categorie.length).toBeGreaterThan(0);
    expect((await leggiArchivioDaFile(file)).ok).toBe(true);
  });

  it('salva e rilegge i dati', async () => {
    await salvaArchivio(file, archivioConSpesa(42.5));
    const esito = await caricaArchivio(file);
    expect(esito.creato).toBe(false);
    expect(esito.archivio.transazioni[0]?.importo).toBe(42.5);
  });

  it('ripristina dal backup quando il file è corrotto', async () => {
    await salvaArchivio(file, archivioConSpesa(10));
    await salvaArchivio(file, archivioConSpesa(20)); // il .bak contiene la versione con 10
    await writeFile(file, '{ corrotto', 'utf8');

    const esito = await caricaArchivio(file);
    expect(esito.ripristinatoDaBackup).toBe(true);
    expect(esito.archivio.transazioni[0]?.importo).toBe(10);
    expect(esito.avviso).toMatch(/ripristinato/);
    const elenco = await readdir(path.dirname(file));
    expect(elenco.some((n) => n.includes('.corrotto-'))).toBe(true);
    expect((await leggiArchivioDaFile(file)).ok).toBe(true);
  });

  it('riparte da un archivio vuoto se file e backup sono corrotti', async () => {
    await scriviFileAtomico(file, 'non json');
    await scriviFileAtomico(`${file}.bak`, '{"versione": 1}');
    const esito = await caricaArchivio(file);
    expect(esito.creato).toBe(true);
    expect(esito.ripristinatoDaBackup).toBe(false);
    expect(esito.avviso).toMatch(/danneggiato/);
    expect(esito.archivio.transazioni).toEqual([]);
  });

  it('considera corrotto un JSON valido ma con schema errato', async () => {
    await scriviFileAtomico(file, JSON.stringify({ versione: 1, categorie: 'no' }));
    const esito = await caricaArchivio(file);
    expect(esito.creato).toBe(true);
    expect(esito.avviso).toBeDefined();
  });
});

describe('salvataggio', () => {
  it('rifiuta dati non validi lasciando intatto il file esistente', async () => {
    await salvaArchivio(file, archivioConSpesa(5));
    const prima = await readFile(file, 'utf8');
    await expect(salvaArchivio(file, archivioConSpesa(-5))).rejects.toBeInstanceOf(
      ErroreValidazione,
    );
    expect(await readFile(file, 'utf8')).toBe(prima);
  });

  it('conserva il backup della versione precedente valida', async () => {
    await salvaArchivio(file, archivioConSpesa(1));
    await salvaArchivio(file, archivioConSpesa(2));
    expect(importoDi(await leggiArchivioDaFile(`${file}.bak`))).toBe(1);
  });

  it('non sovrascrive il backup con un file corrotto', async () => {
    await salvaArchivio(file, archivioConSpesa(1));
    await salvaArchivio(file, archivioConSpesa(2));
    await writeFile(file, 'spazzatura', 'utf8');
    await salvaArchivio(file, archivioConSpesa(3));
    expect(importoDi(await leggiArchivioDaFile(`${file}.bak`))).toBe(1);
  });

  it('scrive JSON leggibile e coerente con la serializzazione', async () => {
    const a = archivioConSpesa(7);
    await salvaArchivio(file, a);
    expect(await readFile(file, 'utf8')).toBe(serializzaArchivio(a));
  });
});

describe('configurazione', () => {
  it('ricorda il percorso scelto', async () => {
    await scriviConfig(cartella, { percorsoFile: '/qualche/percorso/dati.json' });
    expect(await leggiConfig(cartella)).toEqual({ percorsoFile: '/qualche/percorso/dati.json' });
  });

  it('restituisce una configurazione vuota se il file manca o è invalido', async () => {
    expect(await leggiConfig(cartella)).toEqual({});
    await writeFile(path.join(cartella, 'config.json'), '{{{', 'utf8');
    expect(await leggiConfig(cartella)).toEqual({});
    await writeFile(path.join(cartella, 'config.json'), '{"percorsoFile": 5}', 'utf8');
    expect(await leggiConfig(cartella)).toEqual({});
  });
});
