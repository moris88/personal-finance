import { describe, expect, it } from 'vitest';
import {
  creaArchivioVuoto,
  deserializzaArchivio,
  serializzaArchivio,
  validaArchivio,
} from './archivio';
import {
  aggiungiMovimento,
  aggiungiPortafoglio,
  eliminaMovimento,
  eliminaPortafoglio,
  modificaPortafoglio,
} from './operazioni';
import {
  movimentiOrdinati,
  progressoPortafoglio,
  saldoPortafoglio,
  totaleRisparmi,
} from './portafogli';

const dati = {
  nome: 'Vacanze',
  colore: '#0ea5e9',
  saldoIniziale: 500,
  dataInizio: '2026-01-01',
  obiettivo: 2000,
  scadenza: '2026-12-31',
};

function conPortafoglio() {
  const a = aggiungiPortafoglio(creaArchivioVuoto(), dati);
  return { a, id: a.portafogli[0]?.id ?? '' };
}

describe('portafogli di risparmio', () => {
  it('si inizializza con saldo iniziale e budget e parte senza movimenti', () => {
    const { a } = conPortafoglio();
    const p = a.portafogli[0];
    expect(p).toMatchObject({
      nome: 'Vacanze',
      saldoIniziale: 500,
      obiettivo: 2000,
      movimenti: [],
    });
    expect(saldoPortafoglio(p as never)).toBe(500);
    expect(validaArchivio(a).ok).toBe(true);
  });

  it('calcola il saldo con versamenti e prelievi, senza errori di virgola mobile', () => {
    const { a, id } = conPortafoglio();
    let b = aggiungiMovimento(a, id, { tipo: 'versamento', importo: 0.1, data: '2026-02-01' });
    b = aggiungiMovimento(b, id, { tipo: 'versamento', importo: 0.2, data: '2026-03-01' });
    b = aggiungiMovimento(b, id, { tipo: 'prelievo', importo: 100, data: '2026-04-01' });
    const p = b.portafogli[0];
    if (!p) throw new Error('manca il portafoglio');
    expect(saldoPortafoglio(p)).toBe(400.3);
    expect(saldoPortafoglio(p, '2026-02-15')).toBe(500.1);
    expect(movimentiOrdinati(p).map((m) => m.data)).toEqual([
      '2026-04-01',
      '2026-03-01',
      '2026-02-01',
    ]);
  });

  it('impedisce prelievi oltre il saldo e cancellazioni che portano in negativo', () => {
    const { a, id } = conPortafoglio();
    expect(() =>
      aggiungiMovimento(a, id, { tipo: 'prelievo', importo: 500.01, data: '2026-02-01' }),
    ).toThrow(/insufficiente/);
    const b = aggiungiMovimento(a, id, { tipo: 'versamento', importo: 100, data: '2026-02-01' });
    const c = aggiungiMovimento(b, id, { tipo: 'prelievo', importo: 600, data: '2026-03-01' });
    const versamento = c.portafogli[0]?.movimenti[0];
    expect(() => eliminaMovimento(c, id, versamento?.id ?? '')).toThrow(/negativo/);
  });

  it('calcola progresso, mancante e versamento mensile consigliato', () => {
    const { a, id } = conPortafoglio();
    const b = aggiungiMovimento(a, id, { tipo: 'versamento', importo: 500, data: '2026-02-01' });
    const p = b.portafogli[0];
    if (!p) throw new Error('manca il portafoglio');
    const prog = progressoPortafoglio(p, '2026-06-15');
    expect(prog).toMatchObject({
      saldo: 1000,
      obiettivo: 2000,
      percentuale: 50,
      mancante: 1000,
      raggiunto: false,
    });
    // 6 mesi tra giugno e dicembre: 1000 / 6 = 166,67 arrotondato per eccesso
    expect(prog.versamentoMensileConsigliato).toBe(166.67);
  });

  it("segnala l'obiettivo raggiunto e gestisce portafogli senza budget o con scadenza passata", () => {
    const { a, id } = conPortafoglio();
    const raggiunto = aggiungiMovimento(a, id, {
      tipo: 'versamento',
      importo: 1500,
      data: '2026-02-01',
    });
    const prog = progressoPortafoglio(raggiunto.portafogli[0] as never, '2026-06-15');
    expect(prog).toMatchObject({ raggiunto: true, mancante: 0, percentuale: 100 });
    expect(prog.versamentoMensileConsigliato).toBeUndefined();

    const senza = aggiungiPortafoglio(creaArchivioVuoto(), {
      ...dati,
      obiettivo: undefined,
      scadenza: undefined,
    });
    expect(progressoPortafoglio(senza.portafogli[0] as never, '2026-06-15')).toMatchObject({
      percentuale: 0,
      raggiunto: false,
    });

    const scaduto = progressoPortafoglio(a.portafogli[0] as never, '2027-03-01');
    expect(scaduto.versamentoMensileConsigliato).toBeUndefined();
  });

  it('modifica, elimina e somma più portafogli', () => {
    const { a, id } = conPortafoglio();
    const b = aggiungiPortafoglio(a, {
      ...dati,
      nome: 'Emergenze',
      saldoIniziale: 1000,
      obiettivo: undefined,
      scadenza: undefined,
    });
    expect(totaleRisparmi(b.portafogli)).toBe(1500);
    expect(() => aggiungiPortafoglio(b, { ...dati, nome: 'vacanze' })).toThrow(
      /già un portafoglio/,
    );
    const c = modificaPortafoglio(b, id, { ...dati, nome: 'Viaggio', obiettivo: 3000 });
    expect(c.portafogli[0]).toMatchObject({ nome: 'Viaggio', obiettivo: 3000 });
    expect(eliminaPortafoglio(c, id).portafogli).toHaveLength(1);
  });

  it('i file creati prima dei portafogli restano validi', () => {
    const { portafogli: _ignorato, ...vecchio } = creaArchivioVuoto();
    const esito = validaArchivio(vecchio);
    expect(esito.ok && esito.archivio.portafogli).toEqual([]);
  });

  it('esegue il round-trip su JSON e rifiuta dati incoerenti', () => {
    const { a, id } = conPortafoglio();
    const b = aggiungiMovimento(a, id, {
      tipo: 'versamento',
      importo: 50,
      data: '2026-02-01',
      descrizione: 'Extra',
    });
    expect(deserializzaArchivio(serializzaArchivio(b))).toEqual({ ok: true, archivio: b });
    const rotto = { ...b, portafogli: [{ ...b.portafogli[0], saldoIniziale: -1 }] };
    expect(validaArchivio(rotto).ok).toBe(false);
    const scadenzaPrima = { ...b, portafogli: [{ ...b.portafogli[0], scadenza: '2025-01-01' }] };
    expect(validaArchivio(scadenzaPrima).ok).toBe(false);
  });
});
