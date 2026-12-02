import { type FormEvent, useId, useState } from 'react';
import { isDataISOValida, oggiISO } from '@/domain/date';
import { formatValuta, parseImporto } from '@/domain/format';
import type { DatiMovimento } from '@/domain/operazioni';
import type { TipoMovimento, Valuta } from '@/domain/types';

interface Props {
  tipoIniziale: TipoMovimento;
  saldoAttuale: number;
  valuta: Valuta;
  onSalva: (dati: DatiMovimento) => void;
  onAnnulla: () => void;
  errore?: string | null;
}

export function MovimentoForm({
  tipoIniziale,
  saldoAttuale,
  valuta,
  onSalva,
  onAnnulla,
  errore,
}: Props) {
  const id = useId();
  const [tipo, setTipo] = useState<TipoMovimento>(tipoIniziale);
  const [importo, setImporto] = useState('');
  const [data, setData] = useState(oggiISO());
  const [descrizione, setDescrizione] = useState('');
  const [errImporto, setErrImporto] = useState<string | null>(null);
  const [errData, setErrData] = useState<string | null>(null);

  function invia(evento: FormEvent) {
    evento.preventDefault();
    const valore = parseImporto(importo);
    const importoNonValido = valore === null || valore <= 0;
    const dataNonValida = !isDataISOValida(data);
    setErrImporto(importoNonValido ? 'Inserisci un importo maggiore di zero (es. 150,00)' : null);
    setErrData(dataNonValida ? 'Data non valida' : null);
    if (importoNonValido || dataNonValida || valore === null) return;
    onSalva({ tipo, importo: valore, data, descrizione: descrizione.trim() || undefined });
  }

  return (
    <form onSubmit={invia} className="space-y-4" noValidate>
      <fieldset>
        <legend className="etichetta">Operazione</legend>
        <div className="flex gap-4">
          {(['versamento', 'prelievo'] as const).map((t) => (
            <label key={t} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="radio"
                name={`${id}-tipo`}
                checked={tipo === t}
                onChange={() => setTipo(t)}
              />
              {t === 'versamento' ? 'Versamento' : 'Prelievo'}
            </label>
          ))}
        </div>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Saldo attuale: {formatValuta(saldoAttuale, valuta)}
        </p>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-importo`} className="etichetta">
            Importo (€)
          </label>
          <input
            id={`${id}-importo`}
            className="campo"
            inputMode="decimal"
            placeholder="0,00"
            value={importo}
            onChange={(e) => setImporto(e.target.value)}
            aria-invalid={errImporto ? true : undefined}
          />
          {errImporto && <p className="errore-campo">{errImporto}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-data`} className="etichetta">
            Data
          </label>
          <input
            id={`${id}-data`}
            type="date"
            className="campo"
            value={data}
            onChange={(e) => setData(e.target.value)}
            aria-invalid={errData ? true : undefined}
          />
          {errData && <p className="errore-campo">{errData}</p>}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-descrizione`} className="etichetta">
          Descrizione (facoltativa)
        </label>
        <input
          id={`${id}-descrizione`}
          className="campo"
          maxLength={200}
          value={descrizione}
          onChange={(e) => setDescrizione(e.target.value)}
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
          Registra
        </button>
      </div>
    </form>
  );
}
