# Cursor · Turnier-Detail, Reiter 2–6 an den Prototyp angleichen (K4–K8)

Voraussetzung: Der gemeinsame Kopf mit den Reitern (`TurnierKopf`, Prompt «Turnier-Detail») ist umgesetzt. Diese Runde betrifft nur den **Inhalt unterhalb der Reiter** von fünf Seiten. Vergleichsseiten im Prototyp:

| Reiter in der App | Prototyp |
|---|---|
| Teilnehmer | K4 `#/TurnierTeilnehmer` |
| Gruppen | K5 `#/TurnierGruppen` |
| Gruppenspiele | K6 `#/TurnierSpiele` |
| Tabellen | K7 `#/TurnierTabellen` |
| KO-Phase | K8 `#/TurnierKO` |

**Funktionen, Daten, Berechtigungen und Berechnungen bleiben unverändert.** Es geht nur um Aussehen und Aufbau. Namen, Zahlen und Texte im Prototyp sind Platzhalter: Es werden immer die echten Werte der App angezeigt, nichts erfinden. Hat die App eine Funktion, die der Prototyp nicht zeigt, bleibt sie erhalten und wird im gleichen Stil gestaltet (Regeln unten). Hat der Prototyp etwas, das die App nicht kann, wird es nicht gebaut.

Allgemeine Regeln: Barlow / Barlow Condensed, **keine abgerundeten Ecken** (shadcn-Klassen `rounded-*` entfernen), Farben und Komponenten aus `kickoff-reference.css`. Reihenfolge der Umsetzung: K4, K5, K6, K7, K8. Nach jeder Seite kurz prüfen, ob alles noch funktioniert.

---

## 0. Gemeinsame Bausteine (einmal bauen, überall verwenden)

**Seitenabschnitt-Kopf** (Gruppen, Gruppenspiele, Tabellen, KO): `<h2>` Barlow Condensed Italic 800, Versalien, **44 px**, `letter-spacing .03em`, `margin 0`. Wo Aktionen daneben stehen: `display:flex; justify-content:space-between; align-items:flex-end; gap:16px; flex-wrap:wrap`. Abstand zwischen den Blöcken im Abschnitt 22 px.

**Kleine Überschrift über dem Titel** (nur Teilnehmer und Gruppen): Barlow Condensed 600, 15 px, `letter-spacing .16em`, Versalien, #9AA3B8, gap zum Titel 4 px.

**Karte:** `background #141824; border-top 4px solid <Farbe>; clip-path: polygon(0 0,100% 0,100% calc(100% - 22px),calc(100% - 22px) 100%,0 100%)`. Die Ecke ist 22 px, bei kleineren Karten angegeben (20 / 16). Innenabstand und Titelgrösse stehen bei der jeweiligen Karte.

**Buttons** (alle Barlow Condensed Italic 800, Versalien):

| Art | Höhe | Aussehen |
|---|---|---|
| Primär | 52 px (in Tabellen/Dialogen 48) | Hintergrund #C6FF00, Schrift #0A0C12, `clip-path: polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%)`, 19–20 px, `letter-spacing .06em` |
| Primär Cyan | 52 px | wie Primär, aber #19E3FF (nur «Gesetzte speichern») |
| Sekundär | 52 px | Hintergrund #1E2433, Schrift #FFFFFF, **gerade Kanten**, 19 px, `.06em`, `padding 0 26px` |
| Abbrechen / Rahmen | 48 px | transparent, `border 2px solid #3A4157`, Schrift #F2F5FA, 18 px, `.08em`, `padding 0 22–26px`, gerade Kanten |
| Deaktiviert | wie Primär | Hintergrund #2A3042, Schrift #7E8799, `cursor: not-allowed` |

**Umschalter** (Ansicht-Wechsel in Gruppenspiele und KO): zwei Buttons nebeneinander, `gap 4px`, Höhe 48 px, `padding 0 24px`, 18 px, `.06em`, `clip-path: polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)`, `aria-pressed`. Aktiv: #C6FF00 / Schrift #0A0C12. Inaktiv: #1E2433 / Schrift #C9D0E0.

**Auswahl-Chips** (Gruppe A–F, Runde 1–3): Höhe 44 px, `min-width 64px`, `padding 0 20px`, `border 2px`, 18 px, `.06em`, gerade Kanten, `gap 8px`, `flex-wrap`. Aktiv: Hintergrund und Rahmen #C6FF00, Schrift #0A0C12. Inaktiv: transparent, Rahmen #3A4157, Schrift #F2F5FA.

**Nummern-Plakette** (Teilnehmerzeilen): linke Fläche, volle Zeilenhöhe, Hintergrund #2A3042, Barlow Condensed Italic 800, Schrift #C9D0E0. Breite und Schnitt je nach Seite (unten).

**Tabellenzeilen** überall: Kopfzeile Barlow Condensed 700, 14–15 px, `letter-spacing .1–.14em`, Versalien, #9AA3B8, Unterlinie `2px solid #2A3042`. Datenzeilen Unterlinie `1px solid #232A3B`. Keine Zebra-Streifen, keine Hover-Füllung ausser dem hellen Hintergrund bei Eingabe.

**Eingabefelder:** Hintergrund #0A0C12, `border 2px solid #3A4157`, Schrift #F2F5FA, Fokus: Rahmen #C6FF00 (Fokusring der Seite bleibt 3 px #19E3FF).

**Dialoge** (Ergebnis eintragen, Teilnehmer hinzufügen): Overlay `rgba(5,7,12,.8)`, `role="dialog" aria-modal="true"`, Titel mit `aria-labelledby`. Escape schliesst, Fokus bleibt im Dialog, wenn die App das heute schon kann. Sonst ergänzen.

---

## 1. Teilnehmer (K4)

Zwei Karten untereinander, Abstand 32 px.

### 1a. Karte «Turnier-Teilnehmer (n)» (Kopfrand **Lime**)
`padding 26px 28px 34px; gap 22px`, Ecke 22 px.
- **Kopfzeile:** `flex; space-between; align-items:center; gap 16; wrap`. Links kleine Überschrift «Teilnehmer-Verwaltung» (siehe oben), darunter `<h2>` **34 px**, `.03em`: «Turnier-Teilnehmer (n)». Rechts Primär-Button **«Teilnehmer hinzufügen»**: 52 px, `padding 0 28px`, 20 px, `.06em`, Plus-Symbol 20 px (Linie 3.2) links, `gap 10px`.
- **Liste:** Raster `repeat(3, minmax(0,1fr))`, `gap 10px`, ohne Aufzählungszeichen. Eine Zeile = Kachel: Höhe min. 60 px, Hintergrund #1E2433, `gap 12px`, `padding 0 8px 0 0`.
  - Nummern-Plakette: Breite 46 px, volle Höhe, Hintergrund #2A3042, 20 px, Schrift #C9D0E0, **rechte Kante schräg:** `clip-path: polygon(0 0,100% 0,calc(100% - 10px) 100%,0 100%)`.
  - Name 17 px, Gewicht 700. Darunter Verein 13 px, #9AA3B8 (nur wenn vorhanden). Zeilenhöhe 1.2.
  - Entfernen: Button 40 × 40 px, transparent, X-Symbol 20 px (Linie 2.6), Farbe #9AA3B8, `aria-label` «<Name> entfernen». Funktion unverändert (inklusive Rückfrage, falls die App eine hat).
- Unter 900 px einspaltig.

### 1b. Karte «Gesetzte Spieler (Gruppen-Auslosung)» (Kopfrand **Cyan #19E3FF**)
Gleiche Karte, `padding 26px 28px 34px; gap 22px`.
- Kopfzeile wie oben. Links `<h2>` 34 px, darunter 15 px #C9D0E0: «n Spieler gesetzt. Gesetzte Spieler werden auf verschiedene Gruppen verteilt.» Rechts **Primär-Cyan** «Gesetzte speichern» (52 px, `padding 0 28px`, 20 px).
- **Zweispaltige Liste** (`repeat(2, minmax(0,1fr))`, `column-gap 40px`). Jede Spalte hat oben eine Kopfzeile «Nr. · Name · Gesetzt» (Raster `56px 1fr 120px`, 15 px, `.14em`, #9AA3B8, Unterlinie 2 px #2A3042, `padding 0 0 8px`). Der Prototyp zeigt die Kopfzeile nur einmal über die volle Breite; das ist dort ein Fehler, **in der App Kopfzeile über jeder Spalte** setzen. Unter 900 px eine Spalte, eine Kopfzeile.
- **Zeile:** Raster `56px 1fr 120px`, `align-items:center`, Höhe min. 52 px, Unterlinie 1 px #232A3B. Nummer 18 px, #9AA3B8, Italic 800. Name 17 px, Gewicht 600. Rechts mittig die **Checkbox**: 32 × 32 px, `border 2px solid`, quadratisch. Aus: Rahmen #3A4157, transparent. An: Rahmen und Fläche #19E3FF, Häkchen 18 px (Linie 4, Farbe #0A0C12). `role="checkbox"` und `aria-checked` bleiben.

### 1c. Seitenfenster «Teilnehmer hinzufügen»
Bleibt ein Fenster, das von **rechts** hereinkommt: Breite 520 px (max. 100 %), volle Höhe, Hintergrund #141824, `border-left 4px solid #C6FF00`, `padding 32px`, `gap 18px`, scrollbar.
- Titel 34 px Italic 800 Versalien.
- Suchfeld: Höhe 52 px, Hintergrund #0A0C12, `border 2px solid #2A3042`, `padding 0 16px`, Lupe 20 px #9AA3B8, Eingabe transparent 16 px (keine zweite Box im Feld).
- Zeile «Sortieren» (Label 13 px, `.1em`, Versalien, #9AA3B8; Select 40 px, #1E2433, 15 px; Optionen Nachname / Vorname) und zwei Rahmen-Buttons «Alle auswählen», «Auswahl aufheben» (40 px, `border 2px #3A4157`, Barlow 14 px, Gewicht 600).
- **Liste** (`gap 6px`): Zeile als ganzer Button, Höhe min. 56 px, `padding 0 14px`, `gap 14px`, Hintergrund #1A2030, ausgewählt #232A3B. Links Checkbox 26 × 26 px (`border 2px`, ausgewählt Fläche und Rahmen **Lime**, Häkchen 16 px). Name 17 px Gewicht 700 (bei Sortierung «Nachname» als «Nachname, Vorname»), darunter Verein 13 px #9AA3B8.
- Leer: «Keine weiteren Teilnehmer gefunden.» 16 px #C9D0E0.
- Fuss: `border-top 1px solid #2A3042`, `padding-top 8px`, rechts «Abbrechen» (Rahmen, 48 px, 18 px, `padding 0 24px`) und «Ausgewählte hinzufügen (n)» (48 px, Lime, deaktiviert solange n = 0).

---

## 2. Gruppen (K5)

Kein umgebender Kasten: der Abschnitt liegt direkt auf dem Hintergrund (`gap 22px`).

- **Kopf:** links kleine Überschrift «Gruppenverwaltung» + `<h2>` **44 px** «Gruppen (n)». Rechts drei Buttons, `gap 10px`: **«Neue Gruppe»** (Sekundär, mit Plus 18 px), **«Gruppen generieren»** (Sekundär), **«Spielplan generieren»** (Primär Lime, `padding 0 30px`). Reihenfolge so. Die heutigen Farben (Gelb/Cyan/Pink) entfallen.
- **Formular «Neue Gruppe»** (klappt auf, wie heute): `background #141824; border-left 4px solid #19E3FF; padding 20px 24px; gap 12px; flex-wrap; align-items:flex-end`. Label «Gruppenname» 13 px, `.1em`, Versalien, #9AA3B8; Eingabe 48 px, 17 px; Button «Speichern» 48 px (Lime, deaktiviert solange das Feld leer ist); «Abbrechen» als Rahmen-Button.
- **Raster der Karten:** `repeat(3, minmax(0,1fr))`, `gap 20px`, `align-items:start`. Unter 900 px einspaltig.
- **Gruppenkarte:** Hintergrund #141824, `padding 22px 24px 28px`, `gap 16px`, Ecke 22 px. **Kopfrand-Farbe nach Reihenfolge:** Lime, Cyan, Amber #FFB800, Magenta #FF2E88, dann wieder von vorn (Lime, Cyan, …). Die Farbe hat hier keine Statusbedeutung, nur Unterscheidung.
  1. Titelzeile: `<h3>` 32 px Italic 800, `.03em`, Versalien (Gruppenname) und rechts Plakette «n Spiele»: `padding 3px 12px`, Hintergrund #1E2433, Barlow Condensed 700, 15 px, `.1em`, Versalien, #C9D0E0.
  2. Zeile «Teilnehmer (n)» (Barlow Condensed 700, 16 px, `.12em`, Versalien, #9AA3B8) und rechts Rahmen-Button **«+ Teilnehmer hinzufügen»**: Höhe 36 px, `padding 0 14px`, `border 2px solid #3A4157`, Barlow 13 px, Gewicht 600.
  3. Mitgliederliste, `gap 6px`: Kachel Höhe min. 44 px, Hintergrund #1E2433, `gap 12px`, `padding 0 12px 0 0`. Nummern-Plakette Breite 36 px, 17 px, Schrift #C9D0E0, **gerade Kanten** (nicht schräg wie bei Teilnehmern). Name 16 px, Gewicht 600, `flex:1`. Gesetzte Spieler tragen rechts die Marke **«Gesetzt»**: `padding 1px 8px`, Hintergrund #19E3FF, Schrift #0A0C12, Barlow Condensed Italic 800, 13 px, `.1em`, Versalien.
  4. Fusszeile: Label «Spielfeld» (13 px, `.1em`, Versalien, #9AA3B8) links, rechts Select: Höhe 40 px, `min-width 150px`, kein Rahmen, Hintergrund #1E2433, Schrift #F2F5FA 15 px, `padding 0 12px`. Optionen so, wie die App sie liefert («Kein Spielfeld», «Spielfeld 1» …).
- Alle bestehenden Funktionen der Karte (Gruppe löschen, Teilnehmer entfernen, Verschieben o. Ä.) bleiben. Zusätzliche Aktionen als **Symbol-Button 36 × 36**, transparent, Symbol 18 px, #9AA3B8; Löschen beim Hover #FF2E88. Keine farbigen Flächen.

---

## 3. Gruppenspiele (K6)

Abstand der Blöcke 22 px, danach 32 px zur nächsten Karte.

- **Kopf:** links `<h2>` 44 px «Gruppenspiele». Rechts **Umschalter** «Spielplan pro Gruppe» / «Gesamtspielplan».
- **Chips:** in der Ansicht «pro Gruppe»: «Gruppe A» … (so viele wie Gruppen). In «Gesamtspielplan»: «Runde 1», «Runde 2» … (so viele wie Runden). Aussehen siehe Bausteine.
- **Tabellenkarte:** Hintergrund #141824, Kopfrand **Lime**, `padding 8px 24px 28px`, Ecke 22 px. Die Karte scrollt horizontal (`overflow-x:auto`), der Inhalt hat `min-width 860px`.
  - Spalten (alle Zeilen gleich): `grid-template-columns: 80px 90px 130px minmax(0,1fr) minmax(0,1fr) 150px 180px`.
  - Kopf: Runde · Spiel · Spielfeld · Spieler 1 · Spieler 2 · Ergebnis (zentriert) · Aktion (rechts). Höhe 52 px, 15 px, `.14em`.
  - Datenzeile: Höhe min. 64 px, Unterlinie 1 px #232A3B. Während der Eingabe Hintergrund #1B2232.
    - Runde: 22 px Italic 800, #C9D0E0.
    - Spiel: Nummer 22 px Italic 800. In «Gesamtspielplan» zusätzlich eine kleine Marke mit dem Gruppenbuchstaben: `padding 0 7px`, Hintergrund #2A3042, 14 px, `.08em`, #C9D0E0.
    - Spielfeld: 16 px, #C9D0E0.
    - Spielernamen: 18 px, Gewicht 700, weiss. **Der Sieger wird Lime #C6FF00.** Kein Ergebnis oder Unentschieden: beide weiss.
    - Ergebnis: Barlow Condensed Italic 800, 28 px, `.04em`, «2 : 1», weiss. Noch kein Ergebnis: «- : -» in #7E8799.
    - Aktion: Button Höhe 40 px, `padding 0 20px`, 17 px Italic 800, `.08em`, Versalien, gerade Kanten. **«Eintragen»** (noch kein Ergebnis): Hintergrund und Rahmen Lime, Schrift #0A0C12. **«Ändern»** (Ergebnis vorhanden): transparent, `border 2px solid #3A4157`, Schrift #F2F5FA.
  - **Eingabemodus in der Zeile:** zwei Zahlenfelder 48 × 40 px, zentriert, Hintergrund #0A0C12, `border 2px solid #C6FF00`, Barlow Condensed 800, 22 px, dazwischen «:». Rechts Button «Speichern» 44 × 40 px (Lime, Häkchen 20 px) und «Abbrechen» 44 × 40 px (Rahmen #3A4157, X 18 px). `aria-label` «Ergebnis speichern» / «Eingabe abbrechen». Validierung wie in der App.
- **Karte «Entscheidungsspiele»** (nur anzeigen, wenn es welche gibt): Kopfrand **Magenta #FF2E88**, `padding 24px 28px 32px`, `gap 14px`, Ecke 22 px. `<h2>` 30 px `.04em`. Text 16 px, Zeilenhöhe 1.5, #C9D0E0. Jede Paarung als Zeile: Raster `130px 1fr 1fr 150px`, Höhe min. 60 px, Hintergrund #1E2433, `padding 0 16px`. Gruppe: 20 px Italic 800, Versalien, Magenta. Namen 18 px, 700. Ergebnis 28 px Italic 800, #9AA3B8 «- : -». Dieselbe Eintragen/Ändern-Funktion wie oben, falls die App sie hat.
- Mobil: Karte scrollt seitlich, die Chips umbrechen.

---

## 4. Tabellen (K7)

- `<h2>` 44 px «Tabellen».
- **Raster der Gruppentabellen:** `repeat(2, minmax(0,1fr))`, `gap 20px`, `align-items:start`. Unter 900 px einspaltig.
- **Gruppenkarte:** Hintergrund #141824, Kopfrand-Farbe nach Reihenfolge Lime, Cyan, Amber, Magenta, Lime, Cyan (wie bei Gruppen), `padding 20px 22px 26px`, `gap 10px`, **Ecke 20 px**, `overflow-x:auto`. `<h3>` 30 px Italic 800, `.03em`, `margin 0 0 6px`.
  - Tabelle `min-width 440px`. Spalten: `40px minmax(0,1fr) repeat(4,28px) repeat(2,32px) 42px 40px`, `gap 2px`. Kopf: Rang · Spieler · Sp · S · U · N · LF · LA · Diff · Pkt (so wie die App sie heute beschriftet, Kürzel nicht ändern). Kopfhöhe 36 px, 14 px, `.1em`. Zeilenhöhe min. 48 px, Zeilentext 16 px.
  - **Rang-Plakette:** 34 × 30 px, Barlow Condensed Italic 800, 19 px, rechte Kante schräg `clip-path: polygon(0 0,100% 0,calc(100% - 8px) 100%,0 100%)`. Platz 1: Lime, Schrift #0A0C12. Platz 2: Cyan, Schrift #0A0C12. Ab Platz 3: #2A3042, Schrift #FFFFFF.
  - Spieler: 17 px, 700, eine Zeile, Kürzung mit «…».
  - Zahlenspalten: zentriert, #C9D0E0.
  - **Diff:** Gewicht 600, positiv Lime mit «+», negativ Magenta mit **echtem Minuszeichen «−» (U+2212)**, null #C9D0E0 «0».
  - **Pkt:** Barlow Condensed Italic 800, 24 px, rechtsbündig. Platz 1 Lime, sonst #F2F5FA.
  - Gleichstand unter der Tabelle: 14 px, Magenta, `margin 6px 0 0`, Text wie in der App («Gleichstand mit n Teilnehmern»). Nur zeigen, wenn es einen gibt.
- **Karte «Qualifikationsplan»** (Kopfrand Lime, `padding 24px 28px 32px`, `gap 14px`, Ecke 22 px, `overflow-x:auto`): `<h2>` 34 px. Darunter 15 px #C9D0E0, Text der App («Die besten n Spieler aller Gruppen erreichen das Viertelfinale.», Zahl und Runde aus den echten Daten).
  - Tabelle `min-width 760px`, Spalten `70px 150px minmax(0,1fr) 100px 70px 60px 60px 70px`, `gap 6px`. Kopf: Rang · Status · Spieler · Gruppe · Diff · LF · LA · Pkt. Kopfhöhe 40 px, Zeilenhöhe min. 50 px.
  - Rang 22 px Italic 800, #C9D0E0. **Status-Marke:** `padding 2px 12px`, Barlow Condensed Italic 800, 14 px, `.1em`, Versalien. «Qualifiziert»: Hintergrund Lime, Schrift #0A0C12. «Offen»: Hintergrund #2A3042, Schrift #C9D0E0. Die Statuswörter der App behalten.
  - Spieler 17 px, 700. Gruppe #C9D0E0. Diff, LF, LA wie oben. Pkt 24 px Italic 800, weiss.
  - **Die letzte qualifizierte Zeile** (Grenze) bekommt Hintergrund `rgba(198,255,0,.06)`.

---

## 5. KO-Phase (K8)

- **Kopf:** `<h2>` 44 px «KO-Phase», rechts **Umschalter** «Turnierbaum» / «Liste».

### 5a. Ansicht «Turnierbaum»
- Aussen `overflow-x:auto; padding-bottom:8px`, innen `min-width 1080px; display:flex; gap:28px; align-items:stretch`.
- **Spalten:** `flex:1 1 0; min-width:0; gap 14px`. Spaltentitel `<h3>` Barlow Condensed Italic 800, **26 px**, `.06em`, Versalien, in der Farbe der Runde: Viertelfinale Lime, Halbfinale Cyan, «Finale / Bronze» Lime. Die Spiele einer Spalte stehen in einem Container `flex:1; display:flex; flex-direction:column; justify-content:space-around; gap:18px`, damit sie mittig zu den Spielen der Vorrunde liegen.
- **Spielkarte:** Hintergrund #141824, **Kopfrand 4 px in Rundenfarbe** (Viertelfinale Lime, Halbfinale Cyan, Finale Lime, Bronze Amber), Ecke 16 px.
  - Titelband: `padding 8px 16px`, Hintergrund #1E2433, Schrift #C9D0E0, Barlow Condensed Italic 800, 16 px, `.12em`, Versalien («Spiel 1» … «Finale»). **Beim Finale:** Hintergrund Lime, Schrift #0A0C12.
  - Zwei Spielerzeilen: Höhe min. 48 px, `padding 0 16px`, Name 17 px 700 links, Ergebnis rechts Barlow Condensed Italic 800, 26 px. Trennlinie 1 px #232A3B zwischen den Zeilen. **Sieger-Zeile:** Schrift Lime, Hintergrund `rgba(198,255,0,.10)`. Noch unbekannter Spieler: Text «Offen» in #7E8799, Ergebnis leer.
  - Button-Bereich `padding 10px 16px 18px`, Button volle Breite, 40 px, 17 px Italic 800, `.08em`, Versalien. «Eintragen»: Lime (Rahmen 2 px Lime, Schrift #0A0C12). «Ändern»: transparent, Rahmen #3A4157, Schrift #F2F5FA. **Nicht spielbar** (ein Spieler noch offen): Hintergrund und Rahmen #1E2433, Schrift #7E8799, `cursor: not-allowed`, nicht klickbar.
- Die Anzahl der Spalten richtet sich nach dem echten Turnier (z. B. mit Achtelfinale eine Spalte mehr). Vor dem Viertelfinale liegende Runden bekommen ebenfalls Lime.

### 5b. Ansicht «Liste»
Abschnitte untereinander, `gap 24px`. Je Runde eine Karte: Kopfrand 4 px in Rundenfarbe (Bronze Amber, Halbfinale Cyan, sonst Lime), `padding 20px 24px 26px`, `gap 8px`, Ecke 20 px. `<h3>` 28 px `.04em`, `margin 0 0 6px`. Zeile: Raster `110px minmax(0,1fr) 110px minmax(0,1fr) 150px`, `gap 12px`, Höhe min. 56 px, Unterlinie 1 px #232A3B. Spielname 18 px Italic 800, `.08em`, Versalien, #9AA3B8. Namen 18 px, 700, Sieger Lime. Ergebnis mittig, 26 px Italic 800, «3 : 1» bzw. «- : -». Button 40 px wie oben.

### 5c. Dialog «Ergebnis eintragen»
Zentriert im Overlay (`rgba(5,7,12,.82)`, `padding 24px`). Karte: Breite 520 px (max. 100 %), Hintergrund #141824, **Kopfrand 4 px Lime**, `padding 32px`, `gap 20px`, Ecke 26 px.
- Kleine Überschrift (Spielname, z. B. «Spiel 1»), darunter `<h2>` 36 px Italic 800 Versalien «Ergebnis eintragen».
- Raster `minmax(0,1fr) 84px`, `gap 12px 16px`: Name links (19 px, 700, `<label for>`), Zahlenfeld rechts 84 × 52 px, zentriert, Hintergrund #0A0C12, `border 2px solid #3A4157`, Barlow Condensed 800, 28 px.
- **Fehler** (gleiche Zahl im KO-Spiel): 15 px, Magenta, Text der App («Im KO-Spiel braucht es einen Sieger. Bitte unterschiedliche Werte eingeben.»).
- Buttons rechts, `gap 12px`: «Abbrechen» (Rahmen, 48 px, `padding 0 26px`) und «Speichern» (Lime, 48 px, `padding 0 26px`), 18 px, `.08em`.

---

## 6. Responsive (≤ 900 px und 390 px)

- Alle Raster wie angegeben auf eine Spalte (Teilnehmer 3 → 1, Gesetzte 2 → 1, Gruppen 3 → 1, Tabellen 2 → 1).
- Tabellen mit Mindestbreite (Gruppenspiele 860, Gruppentabelle 440, Qualifikationsplan 760, Turnierbaum 1080) scrollen **seitlich innerhalb ihrer Karte**. Die Seite selbst darf nie seitlich scrollen (`document.scrollingElement.scrollWidth <= innerWidth` prüfen).
- Abschnitt-Titel 44 px laufen auf ≤ 900 px mit `clamp(34px, 9vw, 44px)`. Buttonzeilen mit `flex-wrap`.
- Seitenfenster «Teilnehmer hinzufügen» auf Mobil volle Breite.
- Reiter und Kopf wie im Prompt «Turnier-Detail».

---

## 7. Rückmeldung (bitte genau so)

1. Pro Seite (K4–K8) je ein Screenshot bei **1440 px** und **390 px**, neben dem Prototyp.
2. Eine **Soll/Ist-Tabelle** pro Seite mit den Computed-Werten aus den DevTools für mindestens: h2-Grösse, Kartenrand-Farbe, Kartenpadding, Buttonhöhe, Schriftgrösse der Namen, Abstand zwischen Kacheln. Abweichungen benennen und begründen.
3. Bestätigung, dass **jede Funktion noch läuft**: Teilnehmer hinzufügen und entfernen, Setzen speichern, Gruppe anlegen und Teilnehmer zuordnen, Spielfeld wählen, Gruppen und Spielplan generieren, Ergebnis eintragen und ändern, KO-Ergebnis eintragen (inklusive Fehlermeldung bei Gleichstand), Wechsel der Ansichten.
4. Falls in der App eine Funktion existiert, die in diesem Dokument nicht vorkommt: kurz auflisten und sagen, wie sie gestaltet wurde.

**Nicht verändern:** Login, Seitenleiste, Kopfleiste, Hintergrund, Kopf/Reiter der Turnier-Detailseite, Logik, API, Datenmodell.
