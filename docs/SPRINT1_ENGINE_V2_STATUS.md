# Sprint 1 Engine v2 — Status (lokal G3S)

**Stand:** 2026-12-08 23:55 Europe/Zurich  
**Branch:** `cursor/engine-v2-sprint1-p3-c4bd` (Engine P3, PR #5) · FE-Hygiene: `cursor/engine-v2-fe-hygiene-c4bd` (PR #6)  
**Basis:** `cursor/turnierengine-v2-offline`  
**Stack:** FE http://127.0.0.1:3000 · BE http://localhost:8001 · PG :5433 · `ENGINE_V1_ENABLED=false` · Dev-Bypass/OTP_DEV ok  
**Nicht:** Deploy A/B, Merge, Login/Cyber-Änderungen, Snapshots

## PR-Split

- Engine/P3 + Tests/Docs: [#5](https://github.com/goksche/ibu_sw/pull/5) (schlank für Sourcery/Review)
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
- pytest: **16 passed** (`test_engine_v2_validate` + `test_engine_v2_p3_fixtures`)

## Offene Gaps

- End-to-End Transition mit gespielten Ligaspielen + Decision-Match-Erzeugung noch ohne DB-Integrationstest (Unit/Fixtures vorhanden)
- FE-Hygiene in PR #6; lokal für UI-Boot weiterhin nötig bis gemerged
- Tabs-WIP liegt in Stashes auf `cursor/turnier-tabs-k4-k8-4f67` (`stash@{0}`, `stash@{1}`) — nicht verworfen
- P4 Deploy B / Server A: bewusst nicht

## Reproduce

```bash
cd .worktrees/turnierengine-v2-offline
docker compose -f docker-compose.yml -f docker-compose.g3s.yml --env-file .env.local-g3s up -d postgres backend
cd frontend && npm run dev -- --port 3000 --host 127.0.0.1
# .env.local: VITE_API_URL=http://localhost:8001, VITE_PROXY_TARGET=http://localhost:8001, VITE_PROXY_FALLBACK=off
node scripts/offline_ui_abnahme_engine_v2.mjs
cd backend && python -m pytest tests/test_engine_v2_validate.py tests/test_engine_v2_p3_fixtures.py -q
```
