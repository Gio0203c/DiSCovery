# DiSCovery — Mense DiSCo Lazio Roma

Web App & PWA mobile-first per consultare in tempo reale i menù, gli orari di apertura e lo storico dei piatti delle **6 mense universitarie DiSCo Lazio** a Roma.

## Mense coperte

| Mensa | Gestore | Orari di riferimento | Fonte |
|---|---|---|---|
| **De Lollis** (Sapienza) | CIMAS | Lun–Ven 11:45–15:00 & 18:45–21:00 · Sab 11:45–15:00 | Live da cimasristorazione.com |
| **Casal Bertone** | CIMAS | Lun–Ven 12:00–15:00 & 19:00–21:00 · Sab 12:00–15:00 | Live da cimasristorazione.com |
| **Castro Laurenziano** (Sapienza) | Vivenda | Lun–Ven 11:45–15:00 (solo pranzo) | Ciclo 4 settimane (PDF) |
| **Roma Tre** (Vasca Navale) | Vivenda | Lun–Ven 12:00–15:00 (solo pranzo) | Ciclo 4 settimane (PDF) |
| **Sette Sale** | CIMAS | Lun–Ven 12:00–15:00 (solo pranzo) | Live da cimasristorazione.com |
| **Foro Italico** | CIMAS | Lun–Ven 12:00–15:00 (solo pranzo) | Live da cimasristorazione.com |

*(Per le mense CIMAS, orari e turni effettivi vengono aggiornati dinamicamente dalle rispettive pagine web.)*

## Funzionalità principali

- **Confronto rapido giornaliero (`Menù`)**: selettore giorni Lun–Sab, switch Pranzo/Cena automatico sull'ora di Roma (`Europe/Rome`), stato live *"Aperta ora / Apre tra X min / Chiusa oggi"*, mense preferite in cima, filtri `Vegetariano`, `Vegano`, `Aperte ora` ed esclusione/evidenziazione **allergeni UE 1–14**.
- **Ricerca istantanea (`Cerca`)**: cerca un piatto nella settimana corrente oppure in tutto lo storico del database.
- **Database storico leggero (`Storico DB`)**: archivia ogni settimana e tiene traccia di tutti i piatti serviti (frequenza totale e per mensa, prima/ultima apparizione, varianti, range kcal, settimane archiviate).
- **Ciclo Vivenda (`Vivenda`)**: mostra automaticamente la settimana attiva (`1–4`) e permette di consultare tutte le 4 settimane del menù invernale 2026/2027.
- **PWA installabile su iPhone e Android**:
  - **iOS (Safari)**: Condividi → *Aggiungi alla schermata Home*.
  - **Android (Chrome)**: Menu `⋮` → *Installa app* / *Aggiungi a schermata Home*.

## Architettura del Database Storico

- `data/archive/YYYY-Www.json`: snapshot JSON settimanale con i menù completi di tutte e 6 le mense.
- `data/dishes-db.json`: catalogo deduplicato generato deterministicamente dagli snapshot archiviati e dal ciclo Vivenda.
- `public/data/`: file statici compatti serviti direttamente dal frontend (`menus-current.json`, `dishes-db.json`, `weeks-index.json`, `weeks/*.json`, `vivenda-cycle.json`).
- Grazie al controllo su `contentHash` (SHA-256), la GitHub Action committa su `main` solo quando i menù o il DB storico cambiano realmente.

## Architettura del progetto

```text
DiSCovery/
├── .github/workflows/
│   └── update-and-deploy.yml   # Pipeline CI/CD: scraping schedulato + build statica + deploy Pages
├── data/
│   ├── archive/YYYY-Www.json   # Snapshot settimanali storici (CIMAS + Vivenda)
│   ├── dishes-db.json          # Catalogo storico deduplicato di tutti i piatti serviti
│   ├── vivenda-config.json     # Data di ancoraggio rotazione Vivenda e festività
│   └── vivenda-winter-2026.json# Dataset strutturato delle 4 settimane invernali Vivenda
├── public/
│   ├── data/                   # JSON compatti serviti al frontend (menus-current, dishes-db, weeks)
│   ├── icons/                  # Icone PWA (192x192, 512x512, apple-touch-icon 180x180)
│   ├── manifest.webmanifest    # Configurazione installazione PWA su iOS e Android
│   └── sw.js                   # Service Worker (network-first sui JSON, cache offline su asset)
├── scripts/
│   ├── generate-icons.mjs      # Generatore pure-Node delle icone PNG della PWA
│   └── scrape.ts               # Scraper parallelo CIMAS + generatore Vivenda + rebuild DB storico
├── src/
│   ├── components/             # Viste UI e modali mobile-first (Today, Search, HistoryDb, Vivenda)
│   ├── hooks/                  # Hook per fetch dati JSON e persistenza preferenze in localStorage
│   └── lib/                    # Parser HTML CIMAS, rotazione Vivenda, calcolo fuso Europe/Rome e DB
├── tests/                      # Test unitari Vitest su parser, rotazione, orari e DB storico
└── LICENSE                     # Licenza GNU Affero General Public License v3.0 (AGPLv3)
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

## Hosting (GitHub Pages vs Alternative gratuite per repo privata)

Il workflow [`.github/workflows/update-and-deploy.yml`](.github/workflows/update-and-deploy.yml) aggiorna automaticamente i menù e il database storico tramite GitHub Actions (**ogni 3 ore nella fascia diurna**, dal lunedì al sabato) e costruisce il bundle statico. I browser degli utenti scaricano sempre e solo i file JSON statici dalla cache/CDN (mai i siti CIMAS/DiSCo direttamente), proteggendo così i server originali da qualsiasi traffico ripetuto:

- **GitHub Pages su repository privata**: è supportato sui piani **GitHub Pro / Team / Enterprise**. Se sei studente universitario puoi attivare gratuitamente **GitHub Pro** tramite il **GitHub Student Developer Pack** (oppure rendere pubblica la repo).
- **Alternativa 100% gratuita su repository privata**: collegare questa repository privata a **Cloudflare Pages** o **Vercel** (`Build command: pnpm build`, `Output directory: dist`). Ogni aggiornamento committato dalla GitHub Action su `main` pubblicherà automaticamente la nuova versione dell'app in ~20 secondi.

## Aggiornare il calendario o il menù Vivenda

- Per spostare la rotazione (es. dopo chiusure straordinarie) o aggiungere festività, modifica `data/vivenda-config.json` (`anchorMonday`, `anchorWeekNumber`, `holidays`).
- Al cambio di stagione (es. menù estivo), aggiorna `data/vivenda-winter-2026.json` (o sostituiscilo aggiornando il riferimento in `scripts/scrape.ts`) e riesegui `pnpm scrape`.

## Licenza

Questo progetto è distribuito sotto licenza **GNU Affero General Public License v3.0 (AGPL-3.0-or-later)** — vedi il file [LICENSE](LICENSE). Chiunque modifichi e metta in rete una versione derivata dell'applicazione o dello scraper è tenuto a rilasciare il codice sorgente con la stessa licenza.

## Disclaimer

**DiSCovery** è un progetto studentesco indipendente, gratuito e non commerciale, non affiliato né approvato da **DiSCo Lazio**, **CIMAS Ristorazione** o **Vivenda**. Le informazioni su piatti, calorie, allergeni e orari sono estratte automaticamente dalle pagine pubbliche e dal menù ciclico invernale a scopo informativo: in caso di allergie, intolleranze o variazioni di servizio dell'ultimo minuto, verifica sempre direttamente con il personale della mensa e sui canali ufficiali.
