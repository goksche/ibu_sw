# Kickoff Turnier-Tabs K4–K8 – Soll/Ist & Funktionscheck

Prompt: `docs/CURSOR_PROMPT_TURNIER_TABS.md`  
Turnier: `/tournaments/1` · FE `http://127.0.0.1:3000` · kein Deploy  
Zeit (Europe/Zurich): 2026-12-08

## Screenshots

| Seite | 1440 | 390 |
|---|---|---|
| K4 Teilnehmer | `kickoff-tabs-k4-teilnehmer-1440.png` | `kickoff-tabs-k4-teilnehmer-390.png` |
| K5 Gruppen | `kickoff-tabs-k5-gruppen-1440.png` | `kickoff-tabs-k5-gruppen-390.png` |
| K6 Gruppenspiele | `kickoff-tabs-k6-gruppenspiele-1440.png` | `kickoff-tabs-k6-gruppenspiele-390.png` |
| K7 Tabellen | `kickoff-tabs-k7-tabellen-1440.png` | `kickoff-tabs-k7-tabellen-390.png` |
| K8 KO | `kickoff-tabs-k8-ko-1440.png` | `kickoff-tabs-k8-ko-390.png` |

Rohdaten: `kickoff-tabs-k4-k8-metrics.json`

## Soll/Ist (Computed, 1440 px)

### K4 Teilnehmer
| Merkmal | Soll | Ist | Hinweis |
|---|---|---|---|
| h2 | 34 px | 34 px | `.kickoff-tab-h2-sm` |
| Kartenrand | Lime `#C6FF00` | `rgb(198, 255, 0)` | ok |
| Padding | 26 28 34 | 26px 28px 34px 28px | ok |
| Buttonhöhe | 52 px | 52 px | Primär |
| Namen | 17 px | 17 px | ok |
| Kachel-Gap | 10 px | 10 px | ok |
| Scroll | Seite nicht seitlich | `scrollOk: true` | ok |

### K5 Gruppen
| Merkmal | Soll | Ist | Hinweis |
|---|---|---|---|
| h2 | 44 px | 44 px | ok; mobil clamp → 35.1 px |
| Kartenrand | Lime…zyklus | Lime erste Karte | ok |
| Padding | 22 24 28 | 22px 24px 28px 24px | ok |
| Buttonhöhe | 52 px | 52 px | ok |
| Gruppentitel | 32 px | 32 px | gemessen am h3 |
| Raster-Gap | 20 px | 20 px | ok |

### K6 Gruppenspiele
| Merkmal | Soll | Ist | Hinweis |
|---|---|---|---|
| h2 | 44 px | 44 px | ok |
| Kartenrand | Lime | Lime | ok |
| Padding Tabelle | 8 24 28 | 8px 24px 28px 24px | ok |
| Umschalter-Höhe | 48 px | 48 px | Toggle gemessen |
| Spielernamen | 18 px | 18 px | ok |
| Chip-Gap | 8 px | 8 px | Chips-Container |

### K7 Tabellen
| Merkmal | Soll | Ist | Hinweis |
|---|---|---|---|
| h2 | 44 px | 44 px | ok |
| Kartenrand | Zyklus Lime… | Lime | ok |
| Padding | 20 22 26 | 20px 22px 26px 22px | Ecke 20 px |
| Namen | 17 px | 17 px | ok |
| Raster-Gap | 20 px | 20 px | ok |
| Primär-Button | – | null | Seite hat keinen Primär-CTA |

### K8 KO-Phase
| Merkmal | Soll | Ist | Hinweis |
|---|---|---|---|
| h2 | 44 px | 44 px | ok |
| Umschalter | 48 px | 48 px | Turnierbaum/Liste |
| Karte | je nach Spielen | null | Turnier 1: noch keine KO-Spiele → Leerzustand «Noch keine KO-Spiele vorhanden.» |

## Funktionscheck

- Teilnehmer hinzufügen (Drawer rechts) / entfernen (X + Confirm): UI verdrahtet, Logik unverändert
- Manuell eintragen: Zusatzfunktion, Kickoff-Karte Amber
- Gesetzte speichern: nur wenn Auslosung «seeded» + ≥2 Gruppen; sonst Hinweistext
- Gruppe anlegen, Teilnehmer zuordnen, Spielfeld wählen, Gruppen/Spielplan generieren: K5
- Ergebnis eintragen/ändern (Gruppe + Gesamtspielplan): K6
- Entscheidungsspiele erzeugen/löschen: behalten, Magenta-Karte
- Tabellen + Qualifikationsplan + Mini-Tables/Gesamtrangliste: K7
- KO Turnierbaum/Liste, Dialog Ergebnis, Fehlermeldung bei Gleichstand: K8 (Client-Hinweis + Speichern disabled)
- Ansichtswechsel Gruppenspiele / KO: Umschalter `aria-pressed`

## Zusatzfunktionen (nicht im Prototyp, behalten)

- Manuell Teilnehmer eintragen → Kickoff-Karte
- Entscheidungsspiele erzeugen/löschen → Outline/Icon-Buttons
- Manuelle KO-Paarungen / Bracket-Tools → unter Kickoff-Liste/Baum weiterhin erreichbar
- Gesamtrangliste unter Tabellen → Magenta-Karte

## Nicht geändert

Login, Sidebar, TopBar, Hintergrund, Kickoff-Detail-Kopf/Reiter, API, Datenmodell. Kein Deploy.
