import { describe, expect, it } from 'vitest';
import {
  creaArchivioVuoto,
  deserializzaArchivio,
  serializzaArchivio,
  validaArchivio,
} from './archivio';
import type { Archivio, Transazione } from './types';

const spesa: Transazione = {
  id: 't1',
  tipo: 'spesa',
  importo: 12.5,
  categoriaId: 'sp-trasporti',
  data: '2026-02-03',
  descrizione: 'Treno',
  ricorrenza: { frequenza: 'settimanale', dataFine: '2026-12-31', eccezioni: ['2026-02-10'] },
};

function conTransazioni(...t: Transazione[]): Archivio {
  return { ...creaArchivioVuoto(new Date('2026-01-01T00:00:00Z')), transazioni: t };
}

describe('serializzazione e validazione', () => {
  it("l'archivio vuoto è valido e contiene le categorie predefinite", () => {
    const a = creaArchivioVuoto();
    expect(validaArchivio(a).ok).toBe(true);
    expect(a.categorie.some((c) => c.nome === 'Stipendio' && c.tipo === 'entrata')).toBe(true);
    expect(a.categorie.some((c) => c.nome === 'Assegni / Bonus statali')).toBe(true);
  });

  it('esegue il round-trip senza perdere dati', () => {
    const a = conTransazioni(spesa);
    expect(deserializzaArchivio(serializzaArchivio(a))).toEqual({ ok: true, archivio: a });
  });

  it('ignora il BOM iniziale', () => {
    const esito = deserializzaArchivio(`﻿${serializzaArchivio(creaArchivioVuoto())}`);
    expect(esito.ok).toBe(true);
  });

  it('segnala JSON malformato senza lanciare eccezioni', () => {
    const esito = deserializzaArchivio('{ non è json');
    expect(esito.ok).toBe(false);
    if (!esito.ok) expect(esito.errori[0]).toMatch(/File JSON non valido/);
  });

  it('rifiuta versioni non supportate', () => {
    expect(validaArchivio({ ...creaArchivioVuoto(), versione: 99 }).ok).toBe(false);
  });

  it.each([
    ['importo negativo', { ...spesa, importo: -1 }],
    ['importo zero', { ...spesa, importo: 0 }],
    ['data inesistente', { ...spesa, data: '2026-02-30' }],
    ['categoria inesistente', { ...spesa, categoriaId: 'non-esiste' }],
    ['categoria di tipo diverso', { ...spesa, categoriaId: 'ent-stipendio' }],
    [
      "data fine prima dell'inizio",
      { ...spesa, ricorrenza: { frequenza: 'mensile', dataFine: '2026-01-01' } },
    ],
    ['frequenza sconosciuta', { ...spesa, ricorrenza: { frequenza: 'giornaliera' } }],
  ])('rifiuta: %s', (_nome, t) => {
    expect(validaArchivio({ ...conTransazioni(), transazioni: [t] }).ok).toBe(false);
  });

  it('rifiuta identificativi duplicati', () => {
    const esito = validaArchivio(conTransazioni(spesa, { ...spesa }));
    expect(esito.ok).toBe(false);
    if (!esito.ok) expect(esito.errori.join(' ')).toMatch(/duplicato/);
  });

  it('rifiuta campi mancanti e tipi errati', () => {
    expect(validaArchivio({}).ok).toBe(false);
    expect(validaArchivio(null).ok).toBe(false);
    const preferenzeErrate = { ...creaArchivioVuoto(), preferenze: { tema: 'blu', valuta: 'EUR' } };
    expect(validaArchivio(preferenzeErrate).ok).toBe(false);
  });
});
