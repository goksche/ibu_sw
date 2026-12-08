# Sprint 1 Engine v2 — Status (lokal G3S)

**Stand:** 2026-12-09 00:05 Europe/Zurich  
**Branch:** `cursor/engine-v2-decision-e2e-52e8` (Decision+Transition DB/API-E2E, stacked on #5) · P3: `cursor/engine-v2-sprint1-p3-c4bd` (PR #5) · FE-Hygiene: PR #6  
**Basis:** `cursor/turnierengine-v2-offline`  
**Stack:** FE http://127.0.0.1:3000 · BE http://localhost:8001 · PG :5433 · `ENGINE_V1_ENABLED=false` · Dev-Bypass/OTP_DEV ok  
**Nicht:** Deploy A/B, Merge, Login/Cyber-Änderungen, Snapshots, Kickoff-UI (#7)

## PR-Split

- Engine/P3 + Tests/Docs: [#5](https://github.com/goksche/ibu_sw/pull/5) (schlank für Sourcery/Review)
- Decision+Transition DB/API-E2E: Follow-up auf #5 (`cursor/engine-v2-decision-e2e-52e8`)
- FE-Hygiene (fehlende App-Module): [#6](https://github.com/goksche/ibu_sw/pull/6)

## P2-Gate (O1–O14)

| | |
|--|--|
| Ergebnis | **14/14 grün** (Re-Verify 2026-12-08) |
| Evidenz | `docs/offline-abnahme-results.json`, `docs/offline-abnahme-screenshots/` |
| Script | `scripts/offline_ui_abnahme_engine_v2.mjs` |
| Kern | Workspace Default + Simple, Kickoff/Cyber-Login, Generator Liga/KO, Transitions top_n + advance_all_1to1, W/L + multi_match (O13/O14), Legs=Diff, Legacy Create 410 |

## P3 geliefert (lokal)

- Fixtures/Tests: `backend/tests/test_engine_v2_p3_fixtures.py`
- Quali/Transitions: top_n, top_n_per_group, advance_all_1to1 (Validate + Mirror)
- Tie-Break-Order: `legs` → `diff` Mapping; Ranking-Helper
- Decision: `decision_match` in TB-Order akzeptiert; Decision-Matches aus Primärstatistik ausgeschlossen
- KO-Bausteine: single_match / winner_loser / multi_match (+ Kombis) Validate + Bracket-Fixtures
- Generate-Wiring: `_group_standings` / Quali nutzen Phasen-`tie_break_order` + Scoring-Block
- pytest Unit/Fixtures: **19 passed** (`test_engine_v2_validate` 4 + `test_engine_v2_p3_fixtures` 15)
- DB/API-E2E Decision+Transition: **3 passed** (`test_engine_v2_decision_transition_e2e.py`) — Gesamt **22 passed** mit Postgres `:5433`

## Decision+Transition E2E (Gap geschlossen)

- Fixtures scoped in `test_engine_v2_decision_transition_e2e.py` (kein Root-`conftest` → Unit-Tests behalten SQLite-Default)
- Vorausgesetzt: G3S Postgres Schema migriert (`tournaments`-Tabelle); sonst skip mit Hinweis
- `top_n`: Liga-Scores + Decision via Match-Update-API (`generate_decision_matches_for_group`) → `/generate-next`
- `advance_all_1to1`: alle weiter; `best_of=3` Legs je Bracket-Slot; Blocks `winner_loser` + `multi_match`
- `/transitions/{id}/apply` mit Decision-Keys wie P3-Fixtures (`decision_match` in TB-Order)

## Offene Gaps

- FE-Hygiene in PR #6; lokal für UI-Boot weiterhin nötig bis gemerged
- Kickoff-UI: Scope #7 (nicht hier)
- Tabs-WIP liegt in Stashes auf `cursor/turnier-tabs-k4-k8-4f67` (`stash@{0}`, `stash@{1}`) — nicht verworfen
- P4 Deploy B / Server A: bewusst nicht

## Reproduce

```bash
cd .worktrees/turnierengine-v2-offline
docker compose -f docker-compose.yml -f docker-compose.g3s.yml --env-file .env.local-g3s up -d postgres backend
cd frontend && npm run dev -- --port 3000 --host 127.0.0.1
# .env.local: VITE_API_URL=http://localhost:8001, VITE_PROXY_TARGET=http://localhost:8001, VITE_PROXY_FALLBACK=off
node scripts/offline_ui_abnahme_engine_v2.mjs
cd backend
python -m pytest tests/test_engine_v2_validate.py tests/test_engine_v2_p3_fixtures.py tests/test_engine_v2_decision_transition_e2e.py -q
# → 22 passed (E2E setzt USE_SQLITE=0 lokal in Modul-Fixtures)
```
