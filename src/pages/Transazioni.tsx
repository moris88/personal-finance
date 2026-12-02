import { useMemo, useState } from 'react';
import { Modale } from '@/components/Modale';
import { type DatiTransazione, TransazioneForm } from '@/components/TransazioneForm';
import { COLORE_CATEGORIA_SCONOSCIUTA } from '@/domain/categorie';
import {
  aggiungiMesi,
  chiaveMese,
  fineMese,
  formatDataIT,
  inizioMese,
  nomeMese,
  oggiISO,
} from '@/domain/date';
import { formatValuta } from '@/domain/format';
import {
  aggiungiTransazione,
  eliminaTransazione,
  saltaOccorrenza,
  sostituisciTransazione,
} from '@/domain/operazioni';
import { espandiOccorrenze } from '@/domain/recurrence';
import { calcolaTotali } from '@/domain/stats';
import {
  ETICHETTE_FREQUENZA,
  type Occorrenza,
  type TipoTransazione,
  type Transazione,
} from '@/domain/types';
import { useArchivio } from '@/state/ArchivioContext';

type Modalita = { tipo: 'nuova' } | { tipo: 'modifica'; id: string };
type Vista = 'mese' | 'regole';

const TESTI = {
  entrata: {
    titolo: 'Entrate',
    singolare: 'entrata',
    nuova: 'Nuova entrata',
    vuoto: 'Nessuna entrata in questo mese.',
  },
  spesa: {
    titolo: 'Spese',
    singolare: 'spesa',
    nuova: 'Nuova spesa',
    vuoto: 'Nessuna spesa in questo mese.',
  },
} as const;

export function Transazioni({ tipo }: { tipo: TipoTransazione }) {
  const { archivio, aggiorna } = useArchivio();
  const { valuta } = archivio.preferenze;
  const testi = TESTI[tipo];
  const [mese, setMese] = useState(() => chiaveMese(oggiISO()));
  const [vista, setVista] = useState<Vista>('mese');
  const [modalita, setModalita] = useState<Modalita | null>(null);
  const [daEliminare, setDaEliminare] = useState<Transazione | null>(null);
  const [errore, setErrore] = useState<string | null>(null);

  const categorie = useMemo(
    () => archivio.categorie.filter((c) => c.tipo === tipo),
    [archivio.categorie, tipo],
  );
  const transazioni = useMemo(
    () => archivio.transazioni.filter((t) => t.tipo === tipo),
    [archivio.transazioni, tipo],
  );
  const periodo = useMemo(
    () => ({ da: inizioMese(`${mese}-01`), a: fineMese(`${mese}-01`) }),
    [mese],
  );
  const occorrenze = useMemo(() => espandiOccorrenze(transazioni, periodo), [transazioni, periodo]);
  const totale =
    tipo === 'entrata' ? calcolaTotali(occorrenze).entrate : calcolaTotali(occorrenze).spese;
  const regole = useMemo(
    () =>
      transazioni
        .filter((t) => t.ricorrenza)
        .sort((a, b) => a.descrizione.localeCompare(b.descrizione, 'it')),
    [transazioni],
  );

  const cat = (id: string) => archivio.categorie.find((c) => c.id === id);
  const euro = (n: number) => formatValuta(n, valuta);
  const spostaMese = (delta: number) => setMese(chiaveMese(aggiungiMesi(`${mese}-01`, delta)));
  const trovata =
    modalita?.tipo === 'modifica'
      ? archivio.transazioni.find((t) => t.id === modalita.id)
      : undefined;

  function esegui(operazione: () => void) {
    try {
      operazione();
      setErrore(null);
    } catch (e) {
      setErrore(e instanceof Error ? e.message : String(e));
    }
  }

  function salva(dati: DatiTransazione) {
    esegui(() => {
      if (trovata) aggiorna((a) => sostituisciTransazione(a, { ...dati, id: trovata.id }));
      else aggiorna((a) => aggiungiTransazione(a, dati));
      setModalita(null);
    });
  }

  function riga(t: Transazione, o?: Occorrenza) {
    const c = cat(t.categoriaId);
    return (
      <tr
        key={o ? `${o.transazioneId}-${o.data}` : t.id}
        className="border-t border-slate-200 dark:border-slate-800"
      >
        <td className="whitespace-nowrap py-2 pr-3 tabular-nums">
          {formatDataIT(o ? o.data : t.data)}
        </td>
        <td className="py-2 pr-3">
          {t.descrizione || <span className="text-slate-400">—</span>}
          {t.note && <p className="text-xs text-slate-500 dark:text-slate-400">{t.note}</p>}
        </td>
        <td className="py-2 pr-3">
          <span className="inline-flex items-center gap-2">
            <span
              className="inline-block h-3 w-3 rounded-sm"
              style={{ background: c?.colore ?? COLORE_CATEGORIA_SCONOSCIUTA }}
            />
            {c?.nome ?? 'Categoria eliminata'}
          </span>
        </td>
        <td className="py-2 pr-3">
          {t.ricorrenza ? (
            <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs text-sky-800 dark:bg-sky-950 dark:text-sky-200">
              {ETICHETTE_FREQUENZA[t.ricorrenza.frequenza]}
              {t.ricorrenza.dataFine ? ` fino al ${formatDataIT(t.ricorrenza.dataFine)}` : ''}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </td>
        <td className="whitespace-nowrap py-2 pr-3 text-right font-medium tabular-nums">
          {euro(t.importo)}
        </td>
        <td className="whitespace-nowrap py-2 text-right">
          <button
            type="button"
            className="btn btn-secondario !px-2 !py-1"
            onClick={() => setModalita({ tipo: 'modifica', id: t.id })}
          >
            Modifica
          </button>{' '}
          {o?.ricorrente && (
            <>
              <button
                type="button"
                className="btn btn-secondario !px-2 !py-1"
                title="Salta solo questa occorrenza"
                onClick={() =>
                  esegui(() => aggiorna((a) => saltaOccorrenza(a, o.transazioneId, o.data)))
                }
              >
                Salta
              </button>{' '}
            </>
          )}
          <button
            type="button"
            className="btn btn-pericolo !px-2 !py-1"
            onClick={() => setDaEliminare(t)}
          >
            Elimina
          </button>
        </td>
      </tr>
    );
  }

  const intestazione = (
    <thead>
      <tr className="text-left text-xs uppercase tracking-wide text-slate-500 dark:text-slate-400">
        <th className="pb-2 pr-3 font-medium">{vista === 'mese' ? 'Data' : 'Inizio'}</th>
        <th className="pb-2 pr-3 font-medium">Descrizione</th>
        <th className="pb-2 pr-3 font-medium">Categoria</th>
        <th className="pb-2 pr-3 font-medium">Ricorrenza</th>
        <th className="pb-2 pr-3 text-right font-medium">Importo</th>
        <th className="pb-2 text-right font-medium">
          <span className="sr-only">Azioni</span>
        </th>
      </tr>
    </thead>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">{testi.titolo}</h2>
        <button
          type="button"
          className="btn btn-primario"
          onClick={() => setModalita({ tipo: 'nuova' })}
        >
          + {testi.nuova}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-700"
          role="tablist"
          aria-label="Vista"
        >
          {(['mese', 'regole'] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={vista === v}
              onClick={() => setVista(v)}
              className={`rounded-md px-3 py-1.5 text-sm ${
                vista === v
                  ? 'bg-sky-600 text-white'
                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {v === 'mese' ? 'Per mese' : 'Regole ricorrenti'}
            </button>
          ))}
        </div>
        {vista === 'mese' && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn btn-secondario"
              aria-label="Mese precedente"
              onClick={() => spostaMese(-1)}
            >
              ‹
            </button>
            <span className="min-w-36 text-center font-medium capitalize">{nomeMese(mese)}</span>
            <button
              type="button"
              className="btn btn-secondario"
              aria-label="Mese successivo"
              onClick={() => spostaMese(1)}
            >
              ›
            </button>
            <button
              type="button"
              className="btn btn-secondario"
              onClick={() => setMese(chiaveMese(oggiISO()))}
            >
              Oggi
            </button>
          </div>
        )}
      </div>

      {errore && (
        <p
          role="alert"
          className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950 dark:text-rose-200"
        >
          {errore}
        </p>
      )}

      <div className="card overflow-x-auto">
        {vista === 'mese' ? (
          occorrenze.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">{testi.vuoto}</p>
          ) : (
            <table className="w-full text-sm">
              {intestazione}
              <tbody>
                {occorrenze.map((o) => {
                  const t = transazioni.find((x) => x.id === o.transazioneId);
                  return t ? riga(t, o) : null;
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-300 font-semibold dark:border-slate-700">
                  <td className="pt-3" colSpan={4}>
                    Totale del mese
                  </td>
                  <td className="whitespace-nowrap pt-3 pr-3 text-right tabular-nums">
                    {euro(totale)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            </table>
          )
        ) : regole.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">
            Nessuna {testi.singolare} ricorrente. Imposta una ricorrenza quando aggiungi una{' '}
            {testi.singolare}.
          </p>
        ) : (
          <table className="w-full text-sm">
            {intestazione}
            <tbody>{regole.map((t) => riga(t))}</tbody>
          </table>
        )}
      </div>

      {modalita && (
        <Modale
          titolo={modalita.tipo === 'nuova' ? testi.nuova : `Modifica ${testi.singolare}`}
          onChiudi={() => setModalita(null)}
        >
          <TransazioneForm
            tipo={tipo}
            categorie={categorie}
            iniziale={trovata}
            dataPredefinita={mese === chiaveMese(oggiISO()) ? oggiISO() : `${mese}-01`}
            onSalva={salva}
            onAnnulla={() => setModalita(null)}
          />
        </Modale>
      )}

      {daEliminare && (
        <Modale titolo={`Elimina ${testi.singolare}`} onChiudi={() => setDaEliminare(null)}>
          <p className="text-sm">
            {daEliminare.ricorrenza
              ? `Verranno eliminate tutte le occorrenze della ${testi.singolare} ricorrente "${daEliminare.descrizione || 'senza descrizione'}". Per rimuovere un solo mese usa "Salta".`
              : `Vuoi eliminare ${testi.singolare === 'spesa' ? 'la spesa' : "l'entrata"} "${daEliminare.descrizione || 'senza descrizione'}" di ${euro(daEliminare.importo)}?`}{' '}
            L’operazione non può essere annullata.
          </p>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              className="btn btn-secondario"
              onClick={() => setDaEliminare(null)}
            >
              Annulla
            </button>
            <button
              type="button"
              className="btn btn-pericolo"
              onClick={() => {
                esegui(() => aggiorna((a) => eliminaTransazione(a, daEliminare.id)));
                setDaEliminare(null);
              }}
            >
              Elimina
            </button>
          </div>
        </Modale>
      )}
    </div>
  );
}
