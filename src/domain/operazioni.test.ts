import { describe, expect, it } from 'vitest';
import { creaArchivioVuoto, validaArchivio } from './archivio';
import {
  aggiungiCategoria,
  aggiungiTransazione,
  eliminaCategoria,
  eliminaTransazione,
  impostaPreferenze,
  modificaCategoria,
  saltaOccorrenza,
  sostituisciTransazione,
} from './operazioni';
import { espandiOccorrenze } from './recurrence';

const nuova = {
  tipo: 'entrata' as const,
  importo: 1500,
  categoriaId: 'ent-stipendio',
  data: '2026-01-27',
  descrizione: 'Stipendio',
  ricorrenza: { frequenza: 'mensile' as const },
};

describe("operazioni sull'archivio", () => {
  it("aggiunge, modifica ed elimina una transazione senza mutare l'originale", () => {
    const vuoto = creaArchivioVuoto();
    const a1 = aggiungiTransazione(vuoto, nuova);
    expect(vuoto.transazioni).toHaveLength(0);
    expect(a1.transazioni).toHaveLength(1);
    const t = a1.transazioni[0];
    if (!t) throw new Error('manca la transazione');
    const a2 = sostituisciTransazione(a1, { ...t, importo: 1600, ricorrenza: undefined });
    expect(a2.transazioni[0]?.importo).toBe(1600);
    expect(a2.transazioni[0]?.ricorrenza).toBeUndefined();
    expect(eliminaTransazione(a2, t.id).transazioni).toHaveLength(0);
    expect(validaArchivio(a2).ok).toBe(true);
  });

  it('salta una sola occorrenza di una ricorrenza', () => {
    const a = aggiungiTransazione(creaArchivioVuoto(), nuova);
    const id = a.transazioni[0]?.id ?? '';
    const b = saltaOccorrenza(a, id, '2026-02-27');
    const periodo = { da: '2026-01-01', a: '2026-03-31' };
    const date = espandiOccorrenze(b.transazioni, periodo).map((o) => o.data);
    expect(date).toEqual(['2026-01-27', '2026-03-27']);
  });

  it('gestisce le categorie personalizzate', () => {
    const dati = { nome: 'Freelance', tipo: 'entrata' as const, colore: '#123456' };
    const a = aggiungiCategoria(creaArchivioVuoto(), dati);
    const cat = a.categorie.find((c) => c.nome === 'Freelance');
    expect(cat).toBeDefined();
    expect(() => aggiungiCategoria(a, { ...dati, nome: 'freelance' })).toThrow();
    expect(() => aggiungiCategoria(a, { ...dati, nome: '  ' })).toThrow();
    const b = modificaCategoria(a, cat?.id ?? '', { nome: 'Lavori extra', colore: '#654321' });
    expect(b.categorie.find((c) => c.id === cat?.id)?.nome).toBe('Lavori extra');
    expect(eliminaCategoria(b, cat?.id ?? '').categorie).toHaveLength(a.categorie.length - 1);
  });

  it('non elimina categorie in uso', () => {
    const a = aggiungiTransazione(creaArchivioVuoto(), nuova);
    expect(() => eliminaCategoria(a, 'ent-stipendio')).toThrow(/usata/);
  });

  it('aggiorna le preferenze', () => {
    const a = impostaPreferenze(creaArchivioVuoto(), { tema: 'scuro' });
    expect(a.preferenze).toEqual({ tema: 'scuro', valuta: 'EUR' });
  });
});
