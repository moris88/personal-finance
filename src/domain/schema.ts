import { z } from 'zod';
import { isDataISOValida } from './date';

const id = z.string().min(1, 'Identificativo mancante');
const dataISO = z
  .string()
  .refine(isDataISOValida, { message: 'Data non valida (formato richiesto AAAA-MM-GG)' });

export const tipoSchema = z.enum(['entrata', 'spesa']);
export const frequenzaSchema = z.enum(['settimanale', 'mensile', 'annuale']);
export const temaSchema = z.enum(['chiaro', 'scuro', 'sistema']);
export const valutaSchema = z.enum(['EUR', 'USD', 'GBP', 'CHF']);

export const categoriaSchema = z.object({
  id,
  nome: z.string().trim().min(1, 'Nome categoria mancante').max(60),
  tipo: tipoSchema,
  colore: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Colore non valido (atteso #RRGGBB)'),
  predefinita: z.boolean().optional(),
});

export const ricorrenzaSchema = z.object({
  frequenza: frequenzaSchema,
  dataFine: dataISO.optional(),
  /** Date di singole occorrenze saltate. */
  eccezioni: z.array(dataISO).optional(),
});

export const transazioneSchema = z.object({
  id,
  tipo: tipoSchema,
  importo: z
    .number()
    .finite('Importo non valido')
    .positive("L'importo deve essere maggiore di zero")
    .max(1_000_000_000),
  categoriaId: id,
  /** Data della transazione, oppure di inizio se è ricorrente. */
  data: dataISO,
  descrizione: z.string().max(200),
  note: z.string().max(1000).optional(),
  ricorrenza: ricorrenzaSchema.optional(),
});

export const tipoMovimentoSchema = z.enum(['versamento', 'prelievo']);

export const movimentoSchema = z.object({
  id,
  tipo: tipoMovimentoSchema,
  importo: z
    .number()
    .finite('Importo non valido')
    .positive("L'importo deve essere maggiore di zero")
    .max(1_000_000_000),
  data: dataISO,
  descrizione: z.string().max(200).optional(),
});

export const portafoglioSchema = z
  .object({
    id,
    nome: z.string().trim().min(1, 'Nome portafoglio mancante').max(60),
    colore: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Colore non valido (atteso #RRGGBB)'),
    /** Saldo con cui il portafoglio è stato inizializzato. */
    saldoIniziale: z
      .number()
      .finite()
      .min(0, 'Il saldo iniziale non può essere negativo')
      .max(1_000_000_000),
    dataInizio: dataISO,
    /** Budget / obiettivo di risparmio (facoltativo). */
    obiettivo: z
      .number()
      .finite()
      .positive("L'obiettivo deve essere maggiore di zero")
      .max(1_000_000_000)
      .optional(),
    scadenza: dataISO.optional(),
    note: z.string().max(1000).optional(),
    movimenti: z.array(movimentoSchema).default([]),
  })
  .superRefine((p, ctx) => {
    if (p.scadenza && p.scadenza < p.dataInizio) {
      ctx.addIssue({
        code: 'custom',
        message: 'La scadenza precede la data di inizio',
        path: ['scadenza'],
      });
    }
    const visti = new Set<string>();
    p.movimenti.forEach((m, indice) => {
      if (visti.has(m.id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Identificativo duplicato',
          path: ['movimenti', indice, 'id'],
        });
      }
      visti.add(m.id);
    });
  });

export const preferenzeSchema = z.object({
  tema: temaSchema,
  valuta: valutaSchema,
});

export const archivioSchema = z
  .object({
    versione: z.literal(1),
    categorie: z.array(categoriaSchema),
    transazioni: z.array(transazioneSchema),
    /** Assente nei file creati prima dell'introduzione dei portafogli: vale lista vuota. */
    portafogli: z.array(portafoglioSchema).default([]),
    preferenze: preferenzeSchema,
    aggiornatoIl: z.string(),
  })
  .superRefine((archivio, ctx) => {
    const categorie = new Map(archivio.categorie.map((c) => [c.id, c]));
    if (categorie.size !== archivio.categorie.length) {
      ctx.addIssue({
        code: 'custom',
        message: 'Identificativi di categoria duplicati',
        path: ['categorie'],
      });
    }
    const portafogliVisti = new Set<string>();
    archivio.portafogli.forEach((p, indice) => {
      if (portafogliVisti.has(p.id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Identificativo duplicato',
          path: ['portafogli', indice, 'id'],
        });
      }
      portafogliVisti.add(p.id);
    });
    const visti = new Set<string>();
    archivio.transazioni.forEach((t, indice) => {
      if (visti.has(t.id)) {
        ctx.addIssue({
          code: 'custom',
          message: 'Identificativo duplicato',
          path: ['transazioni', indice, 'id'],
        });
      }
      visti.add(t.id);
      const categoria = categorie.get(t.categoriaId);
      if (!categoria) {
        ctx.addIssue({
          code: 'custom',
          message: 'Categoria inesistente',
          path: ['transazioni', indice, 'categoriaId'],
        });
      } else if (categoria.tipo !== t.tipo) {
        ctx.addIssue({
          code: 'custom',
          message: 'La categoria non corrisponde al tipo',
          path: ['transazioni', indice, 'categoriaId'],
        });
      }
      if (t.ricorrenza?.dataFine && t.ricorrenza.dataFine < t.data) {
        ctx.addIssue({
          code: 'custom',
          message: 'La data di fine precede la data di inizio',
          path: ['transazioni', indice, 'ricorrenza', 'dataFine'],
        });
      }
    });
  });

export const configSchema = z.object({
  percorsoFile: z.string().min(1).optional(),
});
