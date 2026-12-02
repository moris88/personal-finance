import { indiceMese } from './date';
import type { Movimento, Portafoglio } from './types';

const inCentesimi = (euro: number): number => Math.round(euro * 100);

/** Saldo = saldo iniziale + versamenti - prelievi (opzionalmente fino a una certa data inclusa). */
export function saldoPortafoglio(portafoglio: Portafoglio, finoAl?: string): number {
  let centesimi = inCentesimi(portafoglio.saldoIniziale);
  for (const m of portafoglio.movimenti) {
    if (finoAl && m.data > finoAl) continue;
    centesimi += (m.tipo === 'versamento' ? 1 : -1) * inCentesimi(m.importo);
  }
  return centesimi / 100;
}

export function totaleRisparmi(portafogli: Portafoglio[]): number {
  return portafogli.reduce((somma, p) => somma + inCentesimi(saldoPortafoglio(p)), 0) / 100;
}

export interface ProgressoPortafoglio {
  saldo: number;
  obiettivo?: number;
  /** Saldo / obiettivo in percentuale (può superare 100); 0 se non c'è un obiettivo. */
  percentuale: number;
  /** Quanto manca all'obiettivo (0 se raggiunto o assente). */
  mancante: number;
  raggiunto: boolean;
  /** Versamento mensile necessario per arrivare all'obiettivo entro la scadenza. */
  versamentoMensileConsigliato?: number;
}

export function progressoPortafoglio(portafoglio: Portafoglio, oggi: string): ProgressoPortafoglio {
  const saldo = saldoPortafoglio(portafoglio);
  const { obiettivo, scadenza } = portafoglio;
  if (obiettivo === undefined) return { saldo, percentuale: 0, mancante: 0, raggiunto: false };

  const mancanteCent = Math.max(0, inCentesimi(obiettivo) - inCentesimi(saldo));
  const raggiunto = mancanteCent === 0;
  const risultato: ProgressoPortafoglio = {
    saldo,
    obiettivo,
    percentuale: (saldo / obiettivo) * 100,
    mancante: mancanteCent / 100,
    raggiunto,
  };
  if (!raggiunto && scadenza && scadenza >= oggi) {
    const mesi = Math.max(1, indiceMese(scadenza) - indiceMese(oggi));
    risultato.versamentoMensileConsigliato = Math.ceil(mancanteCent / mesi) / 100;
  }
  return risultato;
}

/** Movimenti dal più recente al meno recente. */
export function movimentiOrdinati(portafoglio: Portafoglio): Movimento[] {
  return [...portafoglio.movimenti].sort(
    (a, b) => b.data.localeCompare(a.data) || b.id.localeCompare(a.id),
  );
}
