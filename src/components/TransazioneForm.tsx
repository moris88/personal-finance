import { type FormEvent, useId, useState } from 'react';
import { isDataISOValida, oggiISO } from '@/domain/date';
import { formatNumero, parseImporto } from '@/domain/format';
import type { TipoTransazione } from '@/domain/types';
import {
  type Categoria,
  ETICHETTE_FREQUENZA,
  type Frequenza,
  type Transazione,
} from '@/domain/types';

export type DatiTransazione = Omit<Transazione, 'id'>;

interface Props {
  tipo: TipoTransazione;
  categorie: Categoria[];
  iniziale?: Transazione;
  dataPredefinita?: string;
  onSalva: (dati: DatiTransazione) => void;
  onAnnulla: () => void;
}

type Errori = Partial<Record<'importo' | 'categoria' | 'data' | 'dataFine', string>>;

export function TransazioneForm({
  tipo,
  categorie,
  iniziale,
  dataPredefinita,
  onSalva,
  onAnnulla,
}: Props) {
  const id = useId();
  const [importo, setImporto] = useState(iniziale ? formatNumero(iniziale.importo) : '');
  const [categoriaId, setCategoriaId] = useState(iniziale?.categoriaId ?? categorie[0]?.id ?? '');
  const [data, setData] = useState(iniziale?.data ?? dataPredefinita ?? oggiISO());
  const [descrizione, setDescrizione] = useState(iniziale?.descrizione ?? '');
  const [note, setNote] = useState(iniziale?.note ?? '');
  const [frequenza, setFrequenza] = useState<Frequenza | ''>(iniziale?.ricorrenza?.frequenza ?? '');
  const [dataFine, setDataFine] = useState(iniziale?.ricorrenza?.dataFine ?? '');
  const [errori, setErrori] = useState<Errori>({});

  const etichettaTipo = tipo === 'entrata' ? 'entrata' : 'spesa';

  function invia(evento: FormEvent) {
    evento.preventDefault();
    const nuoviErrori: Errori = {};
    const valore = parseImporto(importo);
    if (valore === null || valore <= 0)
      nuoviErrori.importo = 'Inserisci un importo valido maggiore di zero (es. 1.234,56)';
    if (!categorie.some((c) => c.id === categoriaId))
      nuoviErrori.categoria = 'Seleziona una categoria';
    if (!isDataISOValida(data)) nuoviErrori.data = 'Inserisci una data valida';
    if (frequenza && dataFine) {
      if (!isDataISOValida(dataFine)) nuoviErrori.dataFine = 'Data di fine non valida';
      else if (isDataISOValida(data) && dataFine < data)
        nuoviErrori.dataFine = 'La data di fine non può precedere quella di inizio';
    }
    setErrori(nuoviErrori);
    if (Object.keys(nuoviErrori).length > 0 || valore === null) return;

    onSalva({
      tipo,
      importo: valore,
      categoriaId,
      data,
      descrizione: descrizione.trim(),
      note: note.trim() === '' ? undefined : note.trim(),
      ricorrenza: frequenza
        ? {
            frequenza,
            dataFine: dataFine || undefined,
            eccezioni: iniziale?.ricorrenza?.eccezioni,
          }
        : undefined,
    });
  }

  return (
    <form onSubmit={invia} className="space-y-4" noValidate>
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
            aria-invalid={errori.importo ? true : undefined}
          />
          {errori.importo && <p className="errore-campo">{errori.importo}</p>}
        </div>
        <div>
          <label htmlFor={`${id}-categoria`} className="etichetta">
            {tipo === 'entrata' ? 'Fonte / categoria' : 'Categoria'}
          </label>
          <select
            id={`${id}-categoria`}
            className="campo"
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
          >
            {categorie.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nome}
              </option>
            ))}
          </select>
          {errori.categoria && <p className="errore-campo">{errori.categoria}</p>}
        </div>
      </div>

      <div>
        <label htmlFor={`${id}-data`} className="etichetta">
          {frequenza ? 'Data di inizio' : 'Data'}
        </label>
        <input
          id={`${id}-data`}
          type="date"
          className="campo"
          value={data}
          onChange={(e) => setData(e.target.value)}
          aria-invalid={errori.data ? true : undefined}
        />
        {errori.data && <p className="errore-campo">{errori.data}</p>}
      </div>

      <div>
        <label htmlFor={`${id}-descrizione`} className="etichetta">
          Descrizione
        </label>
        <input
          id={`${id}-descrizione`}
          className="campo"
          maxLength={200}
          placeholder={
            tipo === 'entrata' ? 'Es. Stipendio di dicembre' : 'Es. Affitto appartamento'
          }
          value={descrizione}
          onChange={(e) => setDescrizione(e.target.value)}
        />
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

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={`${id}-frequenza`} className="etichetta">
            Ricorrenza
          </label>
          <select
            id={`${id}-frequenza`}
            className="campo"
            value={frequenza}
            onChange={(e) => setFrequenza(e.target.value as Frequenza | '')}
          >
            <option value="">Nessuna (una tantum)</option>
            {(Object.keys(ETICHETTE_FREQUENZA) as Frequenza[]).map((f) => (
              <option key={f} value={f}>
                {ETICHETTE_FREQUENZA[f]}
              </option>
            ))}
          </select>
        </div>
        {frequenza && (
          <div>
            <label htmlFor={`${id}-fine`} className="etichetta">
              Data di fine (facoltativa)
            </label>
            <input
              id={`${id}-fine`}
              type="date"
              className="campo"
              value={dataFine}
              onChange={(e) => setDataFine(e.target.value)}
              aria-invalid={errori.dataFine ? true : undefined}
            />
            {errori.dataFine && <p className="errore-campo">{errori.dataFine}</p>}
          </div>
        )}
      </div>

      {frequenza && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          La {etichettaTipo} viene salvata una sola volta come regola; le singole occorrenze sono
          calcolate automaticamente per ogni mese.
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
