# DiSCovery — Mense DiSCo Lazio Roma

Web App & PWA mobile-first per consultare i menù, gli orari di apertura, le schede nutrizionali ufficiali e il ricettario delle **8 mense di Roma** (le **6 mense universitarie DiSCo Lazio** più le 2 sedi romane aggiuntive CIMAS in fondo all'elenco).

> App online (GitHub Pages): **https://gio0203c.github.io/DiSCovery/**

## Mense coperte

| Mensa | Gestore | Orari di riferimento | Fonte |
|---|---|---|---|
| **De Lollis** (Sapienza) | CIMAS | Lun–Ven 11:45–15:00 & 18:45–21:00 · Sab 11:45–15:00 | Live da cimasristorazione.com |
| **Casal Bertone** | CIMAS | Lun–Ven 12:00–15:00 & 19:00–21:00 · Sab 12:00–15:00 | Live da cimasristorazione.com |
| **Castro Laurenziano** (Sapienza) | Vivenda | Lun–Ven 11:45–15:00 (solo pranzo) | Ciclo 4 settimane + Tabelle PDF |
| **Roma Tre** (Vasca Navale) | Vivenda | Lun–Ven 12:00–15:00 (solo pranzo) | Ciclo 4 settimane + Tabelle PDF |
| **Sette Sale** | CIMAS | Lun–Ven 12:00–15:00 (solo pranzo) | Live da cimasristorazione.com |
| **Foro Italico** | CIMAS | Lun–Ven 12:00–15:00 (solo pranzo) | Live da cimasristorazione.com |
| **Ribotta** *(Città Metropolitana, secondaria)* | CIMAS | Lun–Gio 12:30–15:30 (solo pranzo) | Live da cimasristorazione.com |
| **Centro Olimpico** *(CONI, secondaria)* | CIMAS | Lun–Dom Pranzo e Cena (orari federali) | Live da cimasristorazione.com |

*(Per le mense CIMAS, orari e turni effettivi vengono aggiornati dinamicamente dalle rispettive pagine web.)*

## Funzionalità principali

- **Menù del giorno (`Menù`)**: swipe orizzontale centrato su una mensa alla volta, selettore giorni Lun–Dom, switch **Pranzo / Cena** a tutta larghezza, isole portate colorate, stato live (*Aperta ora / Apre alle ... / Chiusa oggi*), distinzione netta tra **`Veg`** e **`Vegano`**, filtro allergeni UE 1–14, mense preferite, tema **Chiaro / Scuro** e modalità **Liquid Glass (iOS 26)** o **Classico**.
- **Ricettario & Cerca (`Ricettario`)**: vista unificata con barra di ricerca locale (nessun backend né SQL), switch rapido tra **Settimana** (salto diretto a giorno/turno/mensa) e **Ricettario** completo con link a Google/YouTube, **248 tabelle dietetiche ufficiali di Castro Laurenziano** e archivio delle settimane passate.
- **Mappa & Vicinanza (`Mappa`)**: mappa interattiva Leaflet di Roma (tema chiaro/scuro automatico) con pin di stato live delle 8 mense, geolocalizzazione manuale lato client (*privacy-first*), calcolo di distanza e minuti a piedi e indicazioni pedonali dirette.
- **Ciclo Vivenda (`Vivenda`)**: calcola automaticamente la settimana attiva (`Sett. I–IV` su rotazione di 4 settimane) mostrando le date reali di **Castro Laurenziano** e **Roma Tre**.
- **PWA installabile e uso Offline**:
  - Salvataggio automatico del pacchetto settimanale e del ricettario in `localStorage` + Service Worker precache (`sw.js`) con supporto offline su iPhone e Android.
  - **iOS (Safari)**: Condividi → *Aggiungi alla schermata Home* (icona full-bleed `180×180`).
  - **Android (Chrome)**: Menu `⋮` → *Installa app* (con variante `maskable` dedicata).

## Architettura del progetto

```text
DiSCovery/
├── .github/workflows/
│   └── update-and-deploy.yml       # Cron ogni 3 ore (Lun–Sab) + build e deploy GitHub Pages
├── data/
│   ├── archive/YYYY-Www.json       # Snapshot settimanali storici (CIMAS + Vivenda)
│   ├── castro-dietetics.json       # 248 schede dietetiche ufficiali estratte dal PDF Vivenda
│   ├── dishes-db.json              # Catalogo storico deduplicato di tutti i piatti serviti
│   ├── vivenda-config.json         # Ancoraggio rotazione Vivenda a 4 settimane e festività
│   └── vivenda-winter-2026.json    # Dataset delle 4 settimane invernali Vivenda
├── public/
│   ├── data/                       # JSON compatti serviti al frontend (incluso castro-dietetics)
│   ├── icons/                      # Logo SVG vettoriale, varianti maskable e icone PNG PWA
│   ├── favicon.svg                 # Favicon SVG full-bleed
│   ├── manifest.webmanifest        # Manifest PWA iOS / Android
│   └── sw.js                       # Service Worker offline-first / network-first 4s
├── scripts/
│   ├── generate-icons.mjs          # Utility generazione icone base
│   ├── import-castro-dietetics.py  # Estrattore PDF tabelle dietetiche (248 schede + allergeni)
│   └── scrape.ts                   # Scraper parallelo CIMAS + generatore Vivenda + rebuild DB
├── src/
│   ├── components/                 # Viste UI e modali mobile-first (Menù, Ricettario, Mappa, Vivenda)
│   ├── hooks/                      # Hook caricamento JSON, persistenza offline e preferenze locali
│   └── lib/                        # Parser CIMAS, geo/distanze, lookup dietetico, ricette, Vivenda e fuso Roma
├── tests/                          # Suite Vitest (parser, geo, rotazione, orari, dietetica, DB, cache offline)
└── LICENSE                         # Licenza GNU Affero General Public License v3.0 (AGPLv3)
```

## Sviluppo locale

```bash
pnpm install
pnpm scrape         # scarica i menù CIMAS live + genera Vivenda e DB storico
pnpm scrape:offline # usa gli HTML in tests/fixtures/ per test offline
pnpm dev            # avvia il server di sviluppo Vite
pnpm test           # esegue la suite Vitest
pnpm typecheck      # verifica i tipi TypeScript
pnpm build          # crea il bundle statico in dist/
```

## Sincronizzazione e Hosting

Il workflow [`.github/workflows/update-and-deploy.yml`](.github/workflows/update-and-deploy.yml) aggiorna i dati tramite GitHub Actions **ogni 3 ore** nella fascia diurna (Lun–Sab) e pubblica la build statica su **GitHub Pages**. I browser scaricano esclusivamente file JSON statici dalla cache/CDN senza contattare direttamente i siti CIMAS o DiSCo.

## Aggiornare il calendario o le schede Vivenda

- Per spostare la rotazione o aggiungere festività, modifica `data/vivenda-config.json` (`anchorMonday`, `anchorWeekNumber`, `holidays`).
- Per ri-estrarre le tabelle dietetiche da un nuovo PDF: `python3 scripts/import-castro-dietetics.py /percorso/pdf.pdf` e poi `pnpm scrape`.

## Licenza

Questo progetto è distribuito sotto licenza **GNU Affero General Public License v3.0 (AGPL-3.0-or-later)** — vedi il file [LICENSE](LICENSE). Chiunque modifichi e renda accessibile in rete l'applicazione è tenuto a rilasciare il codice sorgente con la stessa licenza.

## Disclaimer

**DiSCovery** è un progetto studentesco indipendente, gratuito e non commerciale, non affiliato né approvato da **DiSCo Lazio**, **CIMAS Ristorazione** o **Vivenda**. Le informazioni su piatti, grammature, calorie, allergeni e orari provengono dalle pagine pubbliche e dai PDF informativi: in caso di allergie, intolleranze o variazioni dell'ultimo minuto, verifica sempre direttamente con il personale della mensa.
