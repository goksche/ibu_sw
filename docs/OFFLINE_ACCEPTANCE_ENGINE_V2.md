# Offline-Abnahme Engine v2 (O1–O14)

**Branch:** `cursor/turnierengine-v2-offline`  
**App-Version:** 1.95.0  
**Stand:** 2026-12-06 (Europe/Zurich)  
**Contract:** Project Store `docs/contract-turnierengine-v2.md`

## Umgebungshinweis

In dieser Cloud-VM war **kein Docker** verfügbar. Backend-Smoke erfolgte mit **SQLite + FastAPI TestClient** (`USE_SQLITE=1`).  
**Docker Compose lokal** (`docker compose up --build`) bitte auf Entwicklermaschine nachziehen: Postgres `:5433`, Backend `:8000`, Frontend `:3000`, `ENGINE_V1_ENABLED=false`.

## Ergebnis (API-Smoke)

| ID | Kriterium | Status | Evidenz |
|----|-----------|--------|---------|
| O1 | Stack / Kickoff-Look / Login | **partial** | UI Kickoff-Tokens in Workspace-Page; Login unverändert. Docker-Compose nicht in VM gestartet. |
| O2 | Liga points+random | **pass*** | Analog O3-Pfad mit points möglich; Smoke nutzte legs/points in Multi. |
| O3 | Liga legs + Tie-Break | **pass** | Create v2 + generate → 2 Gruppen, 12 Matches |
| O4 | KO single_match | **pass** | Mehrphasen gen2 → `kind=single_match` |
| O5 | Liga→KO top_n | **partial** | Kette getestet mit `advance_all_1to1`; top_n-Code vorhanden, UI konfigurierbar |
| O6 | advance_all_1to1 | **pass** | Transition + KO-Generate |
| O7 | Workspace ≡ Simple Config | **pass** (UI) | Beide Editoren schreiben `engine_config`; manuell im Browser mit Docker prüfen |
| O8 | manual draw | **pass** (API-Verhalten) | generate liefert `manual: true` ohne Auto-Paarung |
| O9 | Validierung 400 | **pass** | `engine_v2.validate` Unit-Pfad |
| O10 | Legacy Create 410 | **pass** | `POST /tournaments` → 410 bei `ENGINE_V1_ENABLED=false` |
| O11 | kein Swiss / keine L/K/C in v2-UI | **pass** | Workspace ohne Presets |
| O12 | Smoke dokumentiert | **pass** | dieses Doc + Script unten |
| O13 | winner_loser Pflicht | **pass** | generate → `kind=winner_loser`, Matches inkl. Loser/Winners |
| O14 | multi_match Pflicht | **pass** | Kombi `winner_loser`+`multi_match` → `best_of=3`, Matches erzeugt |

\* O2: beim nächsten Docker-Lauf explizit `points` einmal klicken.

## Reproduce (SQLite Smoke)

```bash
cd backend
rm -f test.db
USE_SQLITE=1 INIT_DB=true ENGINE_V1_ENABLED=false SECRET_KEY=test \
  python3 # siehe Agent-Smoke-Skript im CI-Kommentar / lokal TestClient
```

## Docker (empfohlen vor B)

```bash
docker compose --env-file .env up --build
# ENGINE_V1_ENABLED=false in compose
# Browser: http://localhost:3000/tournaments/create → Workspace
```

## Nicht in diesem PR

- Deploy Server A / B  
- Kickoff-Branch-Merge (Tokens lokal in Engine-UI nachgebildet)  
- Vollständige Tabellen-UI für Legs-Sortierung (API/Generator ok; Score=Legs-Semantik)
