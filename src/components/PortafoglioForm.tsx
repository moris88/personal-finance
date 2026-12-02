import { type FormEvent, useId, useState } from 'react';
import { isDataISOValida, oggiISO } from '@/domain/date';
import { formatNumero, parseImporto } from '@/domain/format';
import type { DatiPortafoglio } from '@/domain/operazioni';
import type { Portafoglio } from '@/domain/types';

interface Props {
  iniziale?: Portafoglio;
  onSalva: (dati: DatiPortafoglio) => void;
  onAnnulla: () => void;
  /** Errore restituito dalle regole di dominio (es. nome duplicato). */
  errore?: string | null;
}

type Errori = Partial<Record<'nome' | 'saldo' | 'data' | 'obiettivo' | 'scadenza', string>>;

export function PortafoglioForm({ iniziale, onSalva, onAnnulla, errore }: Props) {
  const id = useId();
  const [nome, setNome] = useState(iniziale?.nome ?? '');
  const [colore, setColore] = useState(iniziale?.colore ?? '#16a34a');
  const [saldo, setSaldo] = useState(iniziale ? formatNumero(iniziale.saldoIniziale) : '0,00');
  const [dataInizio, setDataInizio] = useState(iniziale?.dataInizio ?? oggiISO());
  const [obiettivo, setObiettivo] = useState(
    iniziale?.obiettivo ? formatNumero(iniziale.obiettivo) : '',
  );
  const [scadenza, setScadenza] = useState(iniziale?.scadenza ?? '');
  const [note, setNote] = useState(iniziale?.note ?? '');
  const [errori, setErrori] = useState<Errori>({});

  function invia(evento: FormEvent) {
    evento.preventDefault();
    const nuovi: Errori = {};
    const valoreSaldo = parseImporto(saldo);
    const valoreObiettivo = obiettivo.trim() === '' ? undefined : parseImporto(obiettivo);
    if (nome.trim() === '') nuovi.nome = 'Inserisci un nome';
    if (valoreSaldo === null)
      nuovi.saldo = 'Importo non valido (es. 1.500,00; usa 0 se parti da zero)';
    if (!isDataISOValida(dataInizio)) nuovi.data = 'Data non valida';
    if (valoreObiettivo === null || (valoreObiettivo !== undefined && valoreObiettivo <= 0)) {
      nuovi.obiettivo = 'Il budget deve essere un importo maggiore di zero';
    }
    if (scadenza && !isDataISOValida(scadenza)) nuovi.scadenza = 'Data non valida';
    else if (scadenza && isDataISOValida(dataInizio) && scadenza < dataInizio) {
      nuovi.scadenza = 'La scadenza non può precedere la data di inizio';
    }
    setErrori(nuovi);
    if (Object.keys(nuovi).length > 0 || valoreSaldo === null || valoreObiettivo === null) return;

    onSalva({
      nome: nome.trim(),
      colore,
      saldoIniziale: valoreSaldo,
      dataInizio,
      obiettivo: valoreObiettivo,
      scadenza: valoreObiettivo !== undefined && scadenza ? scadenza : undefined,
      note: note.trim() === '' ? undefined : note.trim(),
    });
  }

  return (
    <form onSubmit={invia} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <div>
          <label htmlFor={`${id}-nome`} className="etichetta">
            Nome del portafoglio
          </label>
          <input
            id={`${id}-nome`}
            className="campo"
            maxLength={60}
            placeholder="Es. Fondo emergenze, Vacanze, Auto nuova"
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            aria-invalid={errori.nome ? true : undefined}
          />
          {errori.nome && <p className="errore-campo">{errori.nome}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-colore`} className="etichetta">
            Colore
          </label>
          <input
            id={`${id}-colore`}
            type="color"
            className="h-10 w-20 cursor-pointer rounded border border-slate-300 bg-transparent dark:border-slate-700"
            value={colore}
            onChange={(e) => setColore(e.target.value)}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-saldo`} className="etichetta">
            Saldo iniziale (€)
          </label>
          <input
            id={`${id}-saldo`}
            className="campo"
            inputMode="decimal"
            value={saldo}
            onChange={(e) => setSaldo(e.target.value)}
            aria-invalid={errori.saldo ? true : undefined}
          />
          {errori.saldo ? (
            <p className="errore-campo">{errori.saldo}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Quanto hai già messo da parte.
            </p>
          )}
        </div>
        <div>
          <label htmlFor={`${id}-data`} className="etichetta">
            Data di inizio
          </label>
          <input
            id={`${id}-data`}
            type="date"
            className="campo"
            value={dataInizio}
            onChange={(e) => setDataInizio(e.target.value)}
            aria-invalid={errori.data ? true : undefined}
          />
          {errori.data && <p className="errore-campo">{errori.data}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-obiettivo`} className="etichetta">
            Budget / obiettivo (€, facoltativo)
          </label>
          <input
            id={`${id}-obiettivo`}
            className="campo"
            inputMode="decimal"
            placeholder="Es. 3.000,00"
            value={obiettivo}
            onChange={(e) => setObiettivo(e.target.value)}
            aria-invalid={errori.obiettivo ? true : undefined}
          />
          {errori.obiettivo && <p className="errore-campo">{errori.obiettivo}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-scadenza`} className="etichetta">
            Scadenza (facoltativa)
          </label>
          <input
            id={`${id}-scadenza`}
            type="date"
            className="campo"
            value={scadenza}
            disabled={obiettivo.trim() === ''}
            onChange={(e) => setScadenza(e.target.value)}
            aria-invalid={errori.scadenza ? true : undefined}
          />
          {errori.scadenza && <p className="errore-campo">{errori.scadenza}</p>}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-note`} className="etichetta">
          Note
        </label>
        <textarea
          id={`${id}-note`}
          className="campo"
          rows={2}
          maxLength={1000}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>

      {errore && (
        <p role="alert" className="errore-campo">
          {errore}
        </p>
      )}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" className="btn btn-secondario" onClick={onAnnulla}>
          Annulla
        </button>
        <button type="submit" className="btn btn-primario">
          Salva
        </button>
      </div>
    </form>
  );
}
