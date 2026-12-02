import { saldoPortafoglio } from './portafogli';
import type {
  Archivio,
  Categoria,
  Movimento,
  Portafoglio,
  Preferenze,
  TipoTransazione,
  Transazione,
} from './types';

export function generaId(prefisso: string): string {
  const uuid = globalThis.crypto?.randomUUID?.();
  return `${prefisso}-${uuid ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`}`;
}

const tocca = (archivio: Archivio): Archivio => ({
  ...archivio,
  aggiornatoIl: new Date().toISOString(),
});

export function aggiungiTransazione(archivio: Archivio, dati: Omit<Transazione, 'id'>): Archivio {
  return tocca({
    ...archivio,
    transazioni: [...archivio.transazioni, { ...dati, id: generaId('tr') }],
  });
}

export function sostituisciTransazione(archivio: Archivio, transazione: Transazione): Archivio {
  if (!archivio.transazioni.some((t) => t.id === transazione.id)) {
    throw new Error('Transazione non trovata');
  }
  return tocca({
    ...archivio,
    transazioni: archivio.transazioni.map((t) => (t.id === transazione.id ? transazione : t)),
  });
}

export function eliminaTransazione(archivio: Archivio, id: string): Archivio {
  return tocca({ ...archivio, transazioni: archivio.transazioni.filter((t) => t.id !== id) });
}

/** Salta una singola occorrenza di una transazione ricorrente, senza toccare le altre. */
export function saltaOccorrenza(archivio: Archivio, id: string, data: string): Archivio {
  return tocca({
    ...archivio,
    transazioni: archivio.transazioni.map((t) => {
      if (t.id !== id || !t.ricorrenza) return t;
      const eccezioni = new Set([...(t.ricorrenza.eccezioni ?? []), data]);
      return { ...t, ricorrenza: { ...t.ricorrenza, eccezioni: [...eccezioni].sort() } };
    }),
  });
}

export function aggiungiCategoria(
  archivio: Archivio,
  dati: { nome: string; tipo: TipoTransazione; colore: string },
): Archivio {
  const nome = dati.nome.trim();
  if (nome === '') throw new Error('Il nome della categoria è obbligatorio');
  const esiste = archivio.categorie.some(
    (c) => c.tipo === dati.tipo && c.nome.toLowerCase() === nome.toLowerCase(),
  );
  if (esiste) throw new Error('Esiste già una categoria con questo nome');
  const categoria: Categoria = { id: generaId('cat'), nome, tipo: dati.tipo, colore: dati.colore };
  return tocca({ ...archivio, categorie: [...archivio.categorie, categoria] });
}

export function modificaCategoria(
  archivio: Archivio,
  id: string,
  patch: { nome: string; colore: string },
): Archivio {
  const nome = patch.nome.trim();
  if (nome === '') throw new Error('Il nome della categoria è obbligatorio');
  const corrente = archivio.categorie.find((c) => c.id === id);
  if (!corrente) throw new Error('Categoria non trovata');
  const duplicata = archivio.categorie.some(
    (c) => c.id !== id && c.tipo === corrente.tipo && c.nome.toLowerCase() === nome.toLowerCase(),
  );
  if (duplicata) throw new Error('Esiste già una categoria con questo nome');
  return tocca({
    ...archivio,
    categorie: archivio.categorie.map((c) =>
      c.id === id ? { ...c, nome, colore: patch.colore } : c,
    ),
  });
}

export function usiCategoria(archivio: Archivio, id: string): number {
  return archivio.transazioni.filter((t) => t.categoriaId === id).length;
}

export function eliminaCategoria(archivio: Archivio, id: string): Archivio {
  if (usiCategoria(archivio, id) > 0) {
    throw new Error('La categoria è usata da alcune transazioni e non può essere eliminata');
  }
  return tocca({ ...archivio, categorie: archivio.categorie.filter((c) => c.id !== id) });
}

export function impostaPreferenze(archivio: Archivio, patch: Partial<Preferenze>): Archivio {
  return tocca({ ...archivio, preferenze: { ...archivio.preferenze, ...patch } });
}

// ------------------------------------------------------------------ portafogli di risparmio

export type DatiPortafoglio = Omit<Portafoglio, 'id' | 'movimenti'>;
export type DatiMovimento = Omit<Movimento, 'id'>;

function nomeDuplicato(archivio: Archivio, nome: string, escludiId?: string): boolean {
  return archivio.portafogli.some(
    (p) => p.id !== escludiId && p.nome.trim().toLowerCase() === nome.trim().toLowerCase(),
  );
}

function controllaPortafoglio(archivio: Archivio, dati: DatiPortafoglio, escludiId?: string): void {
  if (dati.nome.trim() === '') throw new Error('Il nome del portafoglio è obbligatorio');
  if (nomeDuplicato(archivio, dati.nome, escludiId)) {
    throw new Error('Esiste già un portafoglio con questo nome');
  }
}

export function aggiungiPortafoglio(archivio: Archivio, dati: DatiPortafoglio): Archivio {
  controllaPortafoglio(archivio, dati);
  const portafoglio: Portafoglio = {
    ...dati,
    nome: dati.nome.trim(),
    id: generaId('pf'),
    movimenti: [],
  };
  return tocca({ ...archivio, portafogli: [...archivio.portafogli, portafoglio] });
}

export function modificaPortafoglio(
  archivio: Archivio,
  id: string,
  dati: DatiPortafoglio,
): Archivio {
  const corrente = archivio.portafogli.find((p) => p.id === id);
  if (!corrente) throw new Error('Portafoglio non trovato');
  controllaPortafoglio(archivio, dati, id);
  const aggiornato: Portafoglio = { ...corrente, ...dati, nome: dati.nome.trim() };
  if (saldoPortafoglio(aggiornato) < 0) {
    throw new Error('Con questo saldo iniziale il portafoglio andrebbe in negativo');
  }
  return tocca({
    ...archivio,
    portafogli: archivio.portafogli.map((p) => (p.id === id ? aggiornato : p)),
  });
}

export function eliminaPortafoglio(archivio: Archivio, id: string): Archivio {
  return tocca({ ...archivio, portafogli: archivio.portafogli.filter((p) => p.id !== id) });
}

export function aggiungiMovimento(
  archivio: Archivio,
  portafoglioId: string,
  dati: DatiMovimento,
): Archivio {
  const corrente = archivio.portafogli.find((p) => p.id === portafoglioId);
  if (!corrente) throw new Error('Portafoglio non trovato');
  const aggiornato: Portafoglio = {
    ...corrente,
    movimenti: [...corrente.movimenti, { ...dati, id: generaId('mv') }],
  };
  if (saldoPortafoglio(aggiornato) < 0) throw new Error('Saldo insufficiente nel portafoglio');
  return tocca({
    ...archivio,
    portafogli: archivio.portafogli.map((p) => (p.id === portafoglioId ? aggiornato : p)),
  });
}

export function eliminaMovimento(
  archivio: Archivio,
  portafoglioId: string,
  movimentoId: string,
): Archivio {
  const corrente = archivio.portafogli.find((p) => p.id === portafoglioId);
  if (!corrente) throw new Error('Portafoglio non trovato');
  const aggiornato: Portafoglio = {
    ...corrente,
    movimenti: corrente.movimenti.filter((m) => m.id !== movimentoId),
  };
  if (saldoPortafoglio(aggiornato) < 0) {
    throw new Error('Eliminando questo movimento il saldo diventerebbe negativo');
  }
  return tocca({
    ...archivio,
    portafogli: archivio.portafogli.map((p) => (p.id === portafoglioId ? aggiornato : p)),
  });
}
