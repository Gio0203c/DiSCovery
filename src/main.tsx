/**
 * Punto di ingresso React di DiSCovery.
 * Monta l'app nell'elemento `#root` e registra il Service Worker PWA in produzione.
 */

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';
import { registerServiceWorker } from './lib/pwa';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// Registra il Service Worker PWA solo in produzione con aggiornamento automatico su iOS/Android
registerServiceWorker();
