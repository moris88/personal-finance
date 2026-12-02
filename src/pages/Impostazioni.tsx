import { useId, useState } from 'react';
import { formatValuta } from '@/domain/format';
import { impostaPreferenze } from '@/domain/operazioni';
import type { Tema, Valuta } from '@/domain/types';
import { useArchivio } from '@/state/ArchivioContext';

const TEMI: { valore: Tema; etichetta: string }[] = [
  { valore: 'chiaro', etichetta: 'Chiaro' },
  { valore: 'scuro', etichetta: 'Scuro' },
  { valore: 'sistema', etichetta: 'Sistema' },
];

const VALUTE: { valore: Valuta; etichetta: string }[] = [
  { valore: 'EUR', etichetta: 'Euro (€)' },
  { valore: 'USD', etichetta: 'Dollaro USA ($)' },
  { valore: 'GBP', etichetta: 'Sterlina (£)' },
  { valore: 'CHF', etichetta: 'Franco svizzero (CHF)' },
];

type Messaggio = { tipo: 'ok' | 'errore'; testo: string } | null;

export function Impostazioni() {
  const { archivio, percorso, versioneApp, api, aggiorna, sostituisci } = useArchivio();
  const id = useId();
  const [messaggio, setMessaggio] = useState<Messaggio>(null);
  const [occupato, setOccupato] = useState(false);

  async function esegui(operazione: () => Promise<Messaggio>) {
    setOccupato(true);
    try {
      setMessaggio(await operazione());
    } catch (e) {
      setMessaggio({ tipo: 'errore', testo: e instanceof Error ? e.message : String(e) });
    } finally {
      setOccupato(false);
    }
  }

  const cambiaCartella = () =>
    esegui(async () => {
      const esito = await api.scegliCartella(archivio);
      if (!esito.ok)
        return esito.annullato
          ? null
          : { tipo: 'errore', testo: esito.errore ?? 'Operazione non riuscita' };
      sostituisci(esito.archivio, esito.percorso);
      return { tipo: 'ok', testo: esito.messaggio };
    });

  const esporta = () =>
    esegui(async () => {
      const esito = await api.esportaBackup(archivio);
      if (!esito.ok)
        return esito.annullato
          ? null
          : { tipo: 'errore', testo: esito.errore ?? 'Operazione non riuscita' };
      return { tipo: 'ok', testo: `Backup salvato in ${esito.percorso}` };
    });

  const importa = () =>
    esegui(async () => {
      const esito = await api.importaJson();
      if (!esito.ok)
        return esito.annullato
          ? null
          : { tipo: 'errore', testo: esito.errore ?? 'Operazione non riuscita' };
      sostituisci(esito.archivio, esito.percorso);
      return { tipo: 'ok', testo: esito.messaggio };
    });

  return (
    <div className="max-w-3xl space-y-6">
      <h2 className="text-xl font-semibold">Impostazioni</h2>

      {messaggio && (
        <p
          role={messaggio.tipo === 'errore' ? 'alert' : 'status'}
          className={`rounded-lg p-3 text-sm ${
            messaggio.tipo === 'errore'
              ? 'bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-200'
              : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
          }`}
        >
          {messaggio.testo}
        </p>
      )}

      <section className="card space-y-4">
        <h3 className="font-medium">Salvataggio dei dati</h3>
        <div>
          <p className="etichetta">Percorso del file dati</p>
          <p className="break-all rounded-lg bg-slate-100 p-2 font-mono text-xs dark:bg-slate-800">
            {percorso}
          </p>
          {!api.desktop && (
            <p className="mt-2 text-xs text-slate-500">
              Modalità browser: i dati sono salvati nel browser. La scelta della cartella è
              disponibile nell’app desktop.
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primario"
            disabled={occupato || !api.desktop}
            onClick={cambiaCartella}
          >
            Cambia cartella…
          </button>
          <button
            type="button"
            className="btn btn-secondario"
            disabled={occupato || !api.desktop}
            onClick={() => void api.apriCartella()}
          >
            Apri cartella
          </button>
          <button
            type="button"
            className="btn btn-secondario"
            disabled={occupato}
            onClick={esporta}
          >
            Esporta backup
          </button>
          <button
            type="button"
            className="btn btn-secondario"
            disabled={occupato || !api.desktop}
            onClick={importa}
          >
            Importa JSON…
          </button>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Tutti i dati (entrate, spese, ricorrenze, preferenze) sono in un unico file JSON. A ogni
          salvataggio viene conservata anche la versione precedente (file <code>.bak</code>).
        </p>
      </section>

      <section className="card space-y-3">
        <h3 className="font-medium">Aspetto</h3>
        <fieldset>
          <legend className="etichetta">Tema</legend>
          <div className="flex flex-wrap gap-4">
            {TEMI.map((t) => (
              <label key={t.valore} className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="radio"
                  name={`${id}-tema`}
                  checked={archivio.preferenze.tema === t.valore}
                  onChange={() => aggiorna((a) => impostaPreferenze(a, { tema: t.valore }))}
                />
                {t.etichetta}
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      <section className="card space-y-3">
        <h3 className="font-medium">Valuta e formato numeri</h3>
        <div className="max-w-xs">
          <label htmlFor={`${id}-valuta`} className="etichetta">
            Valuta
          </label>
          <select
            id={`${id}-valuta`}
            className="campo"
            value={archivio.preferenze.valuta}
            onChange={(e) =>
              aggiorna((a) => impostaPreferenze(a, { valuta: e.target.value as Valuta }))
            }
          >
            {VALUTE.map((v) => (
              <option key={v.valore} value={v.valore}>
                {v.etichetta}
              </option>
            ))}
          </select>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Anteprima: <strong>{formatValuta(1234567.89, archivio.preferenze.valuta)}</strong>{' '}
          (separatore delle migliaia “.”, decimali “,”).
        </p>
      </section>

      <section className="card space-y-1">
        <h3 className="font-medium">Informazioni</h3>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Personale Finance · versione <strong>{versioneApp}</strong>
        </p>
      </section>
    </div>
  );
}
