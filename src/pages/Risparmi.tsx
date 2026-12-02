import { useState } from 'react';
import { Modale } from '@/components/Modale';
import { MovimentoForm } from '@/components/MovimentoForm';
import { PortafoglioForm } from '@/components/PortafoglioForm';
import { formatDataIT, oggiISO } from '@/domain/date';
import { formatPercentuale, formatValuta } from '@/domain/format';
import {
  aggiungiMovimento,
  aggiungiPortafoglio,
  eliminaMovimento,
  eliminaPortafoglio,
  modificaPortafoglio,
} from '@/domain/operazioni';
import {
  movimentiOrdinati,
  progressoPortafoglio,
  saldoPortafoglio,
  totaleRisparmi,
} from '@/domain/portafogli';
import type { Portafoglio, TipoMovimento } from '@/domain/types';
import { useArchivio } from '@/state/ArchivioContext';

type Dialogo =
  | { tipo: 'nuovo' }
  | { tipo: 'modifica'; id: string }
  | { tipo: 'movimento'; id: string; operazione: TipoMovimento }
  | { tipo: 'elimina'; id: string };

function messaggio(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function Risparmi() {
  const { archivio, aggiorna } = useArchivio();
  const { valuta } = archivio.preferenze;
  const oggi = oggiISO();
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const euro = (n: number) => formatValuta(n, valuta);

  const apri = (d: Dialogo) => {
    setErrore(null);
    setDialogo(d);
  };
  const chiudi = () => {
    setDialogo(null);
    setErrore(null);
  };
  const portafoglioDi = (id: string): Portafoglio | undefined =>
    archivio.portafogli.find((p) => p.id === id);

  function esegui(operazione: () => void, chiudiDopo = true) {
    try {
      operazione();
      if (chiudiDopo) chiudi();
      else setErrore(null);
    } catch (e) {
      setErrore(messaggio(e));
    }
  }

  const corrente = dialogo && dialogo.tipo !== 'nuovo' ? portafoglioDi(dialogo.id) : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Risparmi</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Totale risparmiato:{' '}
            <strong className="text-slate-900 tabular-nums dark:text-slate-100">
              {euro(totaleRisparmi(archivio.portafogli))}
            </strong>{' '}
            in {archivio.portafogli.length}{' '}
            {archivio.portafogli.length === 1 ? 'portafoglio' : 'portafogli'}
          </p>
        </div>
        <button type="button" className="btn btn-primario" onClick={() => apri({ tipo: 'nuovo' })}>
          + Nuovo portafoglio
        </button>
      </div>

      {errore && !dialogo && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {errore}
        </p>
      )}

      {archivio.portafogli.length === 0 ? (
        <div className="card py-10 text-center text-sm text-slate-500 dark:text-slate-400">
          <p>Non hai ancora nessun portafoglio di risparmio.</p>
          <p className="mt-1">
            Creane uno con un saldo iniziale e, se vuoi, un budget da raggiungere entro una data.
          </p>
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {archivio.portafogli.map((p) => {
            const prog = progressoPortafoglio(p, oggi);
            const percentuale = Math.min(100, Math.max(0, prog.percentuale));
            const movimenti = movimentiOrdinati(p);
            return (
              <section key={p.id} className="card space-y-4" aria-label={`Portafoglio ${p.nome}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-medium">
                      <span
                        className="inline-block h-3 w-3 rounded-sm"
                        style={{ background: p.colore }}
                      />
                      {p.nome}
                    </h3>
                    {p.note && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{p.note}</p>
                    )}
                  </div>
                  <p className="text-right text-2xl font-semibold tabular-nums">
                    {euro(prog.saldo)}
                  </p>
                </div>

                {prog.obiettivo !== undefined ? (
                  <div className="space-y-1">
                    <div
                      role="progressbar"
                      aria-label={`Avanzamento verso il budget di ${p.nome}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(percentuale)}
                      className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                    >
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${percentuale}%`, background: p.colore }}
                      />
                    </div>
                    <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                      <span>
                        {formatPercentuale(prog.percentuale, 0)} di {euro(prog.obiettivo)}
                        {p.scadenza ? ` · entro il ${formatDataIT(p.scadenza)}` : ''}
                      </span>
                      <span>
                        {prog.raggiunto ? '✓ Budget raggiunto' : `Mancano ${euro(prog.mancante)}`}
                      </span>
                    </div>
                    {prog.versamentoMensileConsigliato !== undefined && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Per rispettare la scadenza servono circa{' '}
                        {euro(prog.versamentoMensileConsigliato)} al mese.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Nessun budget impostato.
                  </p>
                )}

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className="btn btn-primario !px-3 !py-1.5"
                    onClick={() => apri({ tipo: 'movimento', id: p.id, operazione: 'versamento' })}
                  >
                    + Versa
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondario !px-3 !py-1.5"
                    onClick={() => apri({ tipo: 'movimento', id: p.id, operazione: 'prelievo' })}
                  >
                    − Preleva
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondario !px-3 !py-1.5"
                    onClick={() => apri({ tipo: 'modifica', id: p.id })}
                  >
                    Modifica
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondario !px-3 !py-1.5"
                    onClick={() => apri({ tipo: 'elimina', id: p.id })}
                  >
                    Elimina
                  </button>
                </div>

                <details className="text-sm">
                  <summary className="cursor-pointer select-none text-slate-600 dark:text-slate-300">
                    Movimenti ({movimenti.length})
                  </summary>
                  <ul className="mt-2 divide-y divide-slate-200 dark:divide-slate-800">
                    {movimenti.map((m) => (
                      <li key={m.id} className="flex items-center justify-between gap-3 py-1.5">
                        <span>
                          <span className="tabular-nums text-slate-500">
                            {formatDataIT(m.data)}
                          </span>{' '}
                          {m.tipo === 'versamento' ? 'Versamento' : 'Prelievo'}
                          {m.descrizione ? ` · ${m.descrizione}` : ''}
                        </span>
                        <span className="flex items-center gap-2">
                          <span
                            className={`tabular-nums ${m.tipo === 'versamento' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}`}
                          >
                            {m.tipo === 'versamento' ? '+' : '−'}
                            {euro(m.importo)}
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondario !px-2 !py-0.5 text-xs"
                            aria-label={`Elimina movimento del ${formatDataIT(m.data)}`}
                            onClick={() =>
                              esegui(() => aggiorna((a) => eliminaMovimento(a, p.id, m.id)), false)
                            }
                          >
                            ✕
                          </button>
                        </span>
                      </li>
                    ))}
                    <li className="flex justify-between gap-3 py-1.5 text-slate-500 dark:text-slate-400">
                      <span>
                        <span className="tabular-nums">{formatDataIT(p.dataInizio)}</span> Saldo
                        iniziale
                      </span>
                      <span className="tabular-nums">{euro(p.saldoIniziale)}</span>
                    </li>
                  </ul>
                </details>
              </section>
            );
          })}
        </div>
      )}

      {dialogo?.tipo === 'nuovo' && (
        <Modale titolo="Nuovo portafoglio" onChiudi={chiudi} larghezza="lg">
          <PortafoglioForm
            errore={errore}
            onAnnulla={chiudi}
            onSalva={(dati) => esegui(() => aggiorna((a) => aggiungiPortafoglio(a, dati)))}
          />
        </Modale>
      )}

      {dialogo?.tipo === 'modifica' && corrente && (
        <Modale titolo={`Modifica ${corrente.nome}`} onChiudi={chiudi} larghezza="lg">
          <PortafoglioForm
            iniziale={corrente}
            errore={errore}
            onAnnulla={chiudi}
            onSalva={(dati) =>
              esegui(() => aggiorna((a) => modificaPortafoglio(a, corrente.id, dati)))
            }
          />
        </Modale>
      )}

      {dialogo?.tipo === 'movimento' && corrente && (
        <Modale
          titolo={`${dialogo.operazione === 'versamento' ? 'Versamento' : 'Prelievo'} · ${corrente.nome}`}
          onChiudi={chiudi}
        >
          <MovimentoForm
            tipoIniziale={dialogo.operazione}
            saldoAttuale={saldoPortafoglio(corrente)}
            valuta={valuta}
            errore={errore}
            onAnnulla={chiudi}
            onSalva={(dati) =>
              esegui(() => aggiorna((a) => aggiungiMovimento(a, corrente.id, dati)))
            }
          />
        </Modale>
      )}

      {dialogo?.tipo === 'elimina' && corrente && (
        <Modale titolo="Elimina portafoglio" onChiudi={chiudi}>
          <p className="text-sm">
            Vuoi eliminare il portafoglio “{corrente.nome}” con saldo{' '}
            {euro(saldoPortafoglio(corrente))} e tutti i suoi {corrente.movimenti.length} movimenti?
            L’operazione non può essere annullata.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn btn-secondario" onClick={chiudi}>
              Annulla
            </button>
            <button
              type="button"
              className="btn btn-pericolo"
              onClick={() => esegui(() => aggiorna((a) => eliminaPortafoglio(a, corrente.id)))}
            >
              Elimina
            </button>
          </div>
        </Modale>
      )}
    </div>
  );
}
