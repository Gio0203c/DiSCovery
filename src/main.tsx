/**
 * Punto di ingresso React di DiSCovery.
 * Monta l'app nell'elemento `#root` e registra il Service Worker PWA in produzione.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Il Service Worker viene registrato solo nella build di produzione per non interferire con HMR
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Registrazione opzionale: l'app funziona regolarmente anche senza SW
    });
  });
}
