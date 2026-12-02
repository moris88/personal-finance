import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

// Evita il lampo di tema sbagliato prima che i dati siano caricati.
try {
  document.documentElement.classList.toggle(
    'dark',
    localStorage.getItem('personale-finance:tema') === 'scuro',
  );
} catch {
  // localStorage non disponibile
}

const radice = document.getElementById('root');
if (!radice) throw new Error('Elemento #root non trovato');
createRoot(radice).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
