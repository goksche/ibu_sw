# Offline-Abnahme Engine v2 (O1–O14)

**Branch:** `cursor/turnierengine-v2-offline`  
**PR:** https://github.com/goksche/ibu_sw/pull/3  
**App-Version:** 1.95.0  
**Stand:** 2026-12-08 23:55 Europe/Zurich (Re-Verify Sprint 1)  
**Maschine:** G3S (lokal)  
**Contract:** Project Store `docs/contract-turnierengine-v2.md` (Store hier nicht gemountet)  
**Re-Verify:** O1–O14 erneut **14/14 grün** — siehe `docs/SPRINT1_ENGINE_V2_STATUS.md`

## Umgebung (G3S)

| Dienst | URL / Port | Hinweis |
|--------|------------|---------|
| Frontend | http://127.0.0.1:3000 | Host-Vite (Docker-Frontend wegen fehlender Branch-Assets + `@/`-Resolve zuerst fehlgeschlagen) |
| Backend | http://localhost:8001 | Docker `ibu_backend` — Host **:8000** belegt durch `gprocess` |
| Postgres | localhost:5433 | Docker `ibu_postgres`, Enums manuell gebootstrapt (`create_type=False`) |
| Flag | `ENGINE_V1_ENABLED=false` | `.env.local-g3s` |

**Kein Deploy** Server A / B.

Worktree: `e:\Projects\finalstage.ch\.worktrees\turnierengine-v2-offline`  
Script: `scripts/offline_ui_abnahme_engine_v2.mjs`  
Screenshots: `docs/offline-abnahme-screenshots/`  
Rohreport: `docs/offline-abnahme-results.json`

## Ergebnis G3S Browser + API (2026-12-06)

| ID | Kriterium | Status | Evidenz |
|----|-----------|--------|---------|
| O1 | Stack / Kickoff-Look / Login | **pass** | Cyber-Login (`Secure Login`, `#04050d`); Health `1.95.0`; OTP DEV → Dashboard. Shot: `O1-login.png`, `O1-dashboard.png` |
| O2 | Liga points+random | **pass** | UI Punkte gewählt; generate → 2 Gruppen, 12 Matches, `draw=random`. `O2-liga-points.png` |
| O3 | Liga legs + Tie-Break | **pass** | Legs (Diff) + Tie-Break-Chips; generate analog. `O3-liga-legs-tiebreak.png` |
| O4 | KO single_match | **pass** | KO + Einzelspiel in Workspace. `O4-ko-single.png` |
| O5 | Liga→KO top_n | **pass** | Mehrphasen-UI + Transition `top_n`; gen1 Liga OK. `O5-O6-mehrphasen.png` |
| O6 | advance_all_1to1 | **pass** | Transition-Select `1:1 alle weiter`. `O5-O6-mehrphasen.png` |
| O7 | Workspace ≡ Simple | **pass** | Default Workspace; Toggle Einfach. `O1-workspace-default.png`, `O7-simple-toggle.png` |
| O8 | manual draw | **pass** | Auslosung „Manuell“. `O8-manual-draw.png` |
| O9 | Validierung 400 | **pass** | `POST /tournaments/v2` invalid scoring → **400** |
| O10 | Legacy Create 410 | **pass** | `POST /tournaments` → **410** „Legacy-Turniererstellung deaktiviert…“. `O10-legacy-route.png` |
| O11 | kein Swiss / keine L/K/C | **pass** | Workspace ohne Swiss/LKC-Presets |
| O12 | Smoke dokumentiert | **pass** | dieses Doc + Script + Screenshots + results.json |
| O13 | winner_loser Pflicht | **pass** | UI Winner/Loser; generate `kind=winner_loser`, 39 Matches. `O13-winner-loser.png` |
| O14 | multi_match Pflicht | **pass** | Mehrspiel + Best-of UI; generate `best_of=3` + winner_loser. `O14-multi-match.png` |

**Gesamt:** 14/14 grün (UI-Abnahme auf G3S).

## Früherer API-Smoke (Cloud-VM, vor G3S)

SQLite/TestClient ohne Docker — siehe Git-Historie dieses Docs; durch G3S-Lauf ersetzt/bestätigt.

## Reproduce G3S

```bash
# Worktree Branch
git fetch origin cursor/turnierengine-v2-offline
git worktree add .worktrees/turnierengine-v2-offline origin/cursor/turnierengine-v2-offline

# Backend/DB (Host :8000 freihalten oder auf 8001 mappen)
cd .worktrees/turnierengine-v2-offline
docker compose --env-file .env.local-g3s up --build -d postgres backend
# Enums einmalig anlegen falls INIT_DB create_type=False scheitert (userrole etc.)

# Frontend lokal (empfohlen wenn Branch-Assets fehlen)
cd frontend && npm install
VITE_API_URL=http://localhost:8001 VITE_PROXY_TARGET=http://localhost:8001 VITE_PROXY_FALLBACK=off npm run dev -- --port 3000

# Abnahme
node scripts/offline_ui_abnahme_engine_v2.mjs
```

Admin für Abnahme: `admin` / `admin123`, E-Mail `admin@example.com` (OTP_DEV_MODE).

## Blocker / Hinweise (lokal behoben, Branch-Hygiene)

1. **Host-Port 8000** auf G3S belegt → Backend auf **8001**.
2. Branch-Frontend referenziert Dateien, die im Commit fehlen bzw. nur lokal untracked im Haupt-Workspace liegen (`vite.apiProxyFallback.ts`, Locales `tr/fr`, `arena-theme.css`, diverse Pages/Components). Für die Abnahme lokal aus dem Dirty-Workspace nachgezogen — **sollte vor Merge in den Branch committed oder Imports bereinigt werden**.
3. Frische Postgres-Volume: native Enums (`userrole`, …) müssen vor `create_all` existieren (`create_type=False`).
4. Project Store `/cursor/stores/bc-43a641c8-…/media/` **nicht gemountet** — Screenshots nur unter Repo-Pfad oben.

## Nicht in diesem Lauf

- Deploy Server A / B  
- Kickoff-Branch-Merge  
- Store-Media-Upload (Pfad nicht erreichbar)
