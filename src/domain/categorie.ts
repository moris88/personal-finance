import type { Categoria } from './types';

export const CATEGORIE_PREDEFINITE: Categoria[] = [
  { id: 'ent-stipendio', nome: 'Stipendio', tipo: 'entrata', colore: '#0284c7', predefinita: true },
  {
    id: 'ent-bonus',
    nome: 'Assegni / Bonus statali',
    tipo: 'entrata',
    colore: '#7c3aed',
    predefinita: true,
  },
  { id: 'ent-extra', nome: 'Entrate extra', tipo: 'entrata', colore: '#0d9488', predefinita: true },
  { id: 'ent-rimborsi', nome: 'Rimborsi', tipo: 'entrata', colore: '#ca8a04', predefinita: true },
  {
    id: 'ent-investimenti',
    nome: 'Investimenti',
    tipo: 'entrata',
    colore: '#16a34a',
    predefinita: true,
  },
  { id: 'sp-affitto', nome: 'Affitto', tipo: 'spesa', colore: '#dc2626', predefinita: true },
  { id: 'sp-mutuo', nome: 'Mutuo', tipo: 'spesa', colore: '#b91c1c', predefinita: true },
  { id: 'sp-bollette', nome: 'Bollette', tipo: 'spesa', colore: '#ea580c', predefinita: true },
  {
    id: 'sp-abbonamenti',
    nome: 'Abbonamenti',
    tipo: 'spesa',
    colore: '#c026d3',
    predefinita: true,
  },
  {
    id: 'sp-alimentari',
    nome: 'Spesa alimentare',
    tipo: 'spesa',
    colore: '#65a30d',
    predefinita: true,
  },
  { id: 'sp-trasporti', nome: 'Trasporti', tipo: 'spesa', colore: '#0891b2', predefinita: true },
  { id: 'sp-salute', nome: 'Salute', tipo: 'spesa', colore: '#e11d48', predefinita: true },
  { id: 'sp-svago', nome: 'Svago', tipo: 'spesa', colore: '#4f46e5', predefinita: true },
  { id: 'sp-altro', nome: 'Altro', tipo: 'spesa', colore: '#64748b', predefinita: true },
];

export const COLORE_CATEGORIA_SCONOSCIUTA = '#94a3b8';
