# Phase 2 – Drachentaler verdienen

## Blasenfangen
- 35 Sekunden pro Runde
- 20 normale Blasen
- 2–4 zufällige Goldblasen
- Normale Belohnung: 20 DT bei 100 %, proportional zur Anzahl gefangener normaler Blasen (abgerundet)
- Goldblasen: zusätzlich 5 DT pro Treffer
- Blasen, Runden und Auszahlung werden serverseitig geprüft; Treffer und Auszahlung sind nur einmal gültig

## Tagesbonus
- +20 DT einmal pro Kalendertag
- Serverseitig gegen doppelte Abholung gesichert

## Pflegebonus
- +2 DT für Streicheln und Spielen
- +2 DT beim Benutzen von Futter
- Tageslimit: 10 DT Pflegebonus

## UI
- Blasenfangen öffnet in einem Modal
- HUD zeigt Zeit, gefangene normale Blasen und Goldblasen
- Ergebnis zeigt Erfolgsquote, Grundbelohnung, Goldbonus und Gesamtauszahlung

## Phase 2 Erweiterung: Memory

- 4x4 Spielfeld mit 8 Symbolpaaren, zufällig gemischt.
- Maximal 10 Fehler. Alle Paare gefunden = Sieg; 10 Fehler = Niederlage.
- Jedes Paar gibt sofort 4 Drachentaler und +2 Spaß.
- Jeder Fehler gibt -1 Spaß.
- Perfektes Spiel (8 Paare, 0 Fehler): zusätzlich +5 DT und +5 Spaß.
- Bereits gefundene Paare werden bei Niederlage behalten und belohnt.
- Sitzungsdeck, Treffer und Fehler werden serverseitig kontrolliert.

## Spaß durch Minispiele
- Blasenfangen: Erfolgsquote bestimmt Spaß (1/3/5/8/12/15 in steigenden Erfolgsschwellen), Goldblasen geben zusätzlich +1 Spaß pro Goldblase, maximal +4.
- Memory: pro Paar +2 Spaß, pro Fehler -1 Spaß, perfekter Abschluss zusätzlich +5 Spaß.
- Spaß wird auf 0 bis 100 begrenzt.


## Neue Pflege-Mechaniken (Implementierung, Werte vorläufig)

- Der allgemeine Spielen-Button ist entfernt. Spaß entsteht über Minigames und verwendete Spiel-Items.
- `dirt` (0-100) und `food_bowl` (0-100) werden serverseitig in `pet_state` gespeichert; bestehende DBs werden beim Start migriert.
- Hungerabbau leert zuerst den Futtertrog. Solange Futter im Trog ist, bleibt Hunger auf 100; erst bei leerem Trog wird Hunger normal reduziert.
- Füttern füllt zuerst Hunger bis 100, dann den Trog bis 100. Futterüberschuss, der nicht in den Trog passt, erhöht `dirt`.
- Zimmer-Aufräumen ist eine Aktion und entfernt vorläufig 25 Schmutzpunkte.
- `bond` ist ein zusätzlicher serverseitiger Wert. Er steigt vorläufig bei Pflegeaktionen und bei dauerhaft gut versorgten Bedürfnissen; bei sehr niedrigen Bedürfnissen sinkt er.
- Selbstständiges Aufräumen ist probabilistisch und bond-abhängig; die aktuell eingestellten Raten sind Platzhalter für späteres Balancing.
- Bubble Catch erhöht vorläufig den Schmutz um 2 und Verbundenheit um 1 bei Abschluss; Memory erhöht beides vorläufig pro Paar-/Fehlerauswertung leicht.
- Während Bubble Catch oder Memory offen sind, wird die Drachi-Darstellung im Habitat ausgeblendet; beim Schließen erscheint sie wieder.

Die Zahlen für Schmutz, Verbundenheit, Aufräumen und selbstständiges Verhalten sind ausdrücklich vorläufig.
