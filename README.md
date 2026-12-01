# Virtual Pet ðŸ¾

Ein kleines selbst gehostetes virtuelles Haustier.

Das Projekt wird als kleines Feierabendprojekt entwickelt.
Ziel ist ein charmantes, grafisches Haustier mit eigenen Bedürfnissen,
Interaktionen und einfachen Animationen.

## Features (geplant)

- [ ] Eigenes Haustier
- [ ] Grafische Zustände
- [ ] Hunger
- [ ] Energie
- [ ] SpaÃŸ
- [ ] Zuneigung
- [ ] Füttern
- [ ] Spielen
- [ ] Streicheln
- [ ] Schlafen
- [ ] CSS-Animationen
- [ ] SQLite-Speicherung
- [ ] Zeitbasierte Entwicklung der Bedürfnisse

## Technologie

- Python
- FastAPI
- HTML
- CSS
- JavaScript
- SQLite

## Entwicklungsumgebung

Python 3.11 oder neuer empfohlen.

### Virtuelle Umgebung erstellen

```powershell
python -m venv .venv
```

### Virtuelle Umgebung aktivieren

```powershell
.\.venv\Scripts\Activate.ps1
```

### Abhängigkeiten installieren

```powershell
pip install -r requirements-dev.txt
```

### Anwendung starten

```powershell
python run.py
```

Die Anwendung ist anschlieÃŸend unter folgender Adresse erreichbar:

http://localhost:8000

## Projektstatus

Das Projekt befindet sich aktuell in der Entwicklungsphase.

## Phase 1 (v0.2): Name, currency, shop and inventory

- Pet name can be changed in the web UI (max. 20 characters) and is saved in SQLite.
- Drachentaler (DT) wallet starts with 100 DT.
- Server-side shop purchase checks and inventory storage.
- First five items: Drachenapfel, Drachenkeks, Honigtöpfchen, Wollknäuel and Drachenball.
- Items can be used from the inventory; effects are applied server-side.
- Legacy direct feeding action is disabled; feeding now uses shop items.


## Phase 2 – Drachentaler verdienen

- Blasenfangen-Minispiel: 20 normale Blasen, 35 Sekunden, 2–4 Goldblasen.
- Normale Belohnung: bis zu 20 DT entsprechend der gefangenen normalen Blasen.
- Goldblasen: +5 DT je Treffer zusätzlich.
- Tagesbonus: +20 DT einmal pro Kalendertag.
- Pflegebonus: +2 DT für Streicheln, Spielen und Füttern; maximal 10 Pflege-DT täglich.
- Spielrunde, Blasen-Treffer und Auszahlung werden serverseitig validiert.

## Erweiterter Item-Katalog

Der Shop-Katalog und die Preise sind zentral in `app/core/shop_logic.py` unter `SHOP_ITEMS` definiert. Verbrauchsitems werden wie bisher ins Inventar gelegt. Permanente Items der Kategorie `upgrade` werden direkt beim Kauf angewendet und können pro Upgrade nur einmal gekauft werden.

Permanente Maximalwerte werden in `pet_state` gespeichert (`max_hunger`, `max_energy`, `max_fun`, `max_affection`, `max_food_bowl`). Die Maximalwerte werden im HUD angezeigt; Bedürfnisleisten skalieren relativ zum jeweiligen Maximum. Minigame-Fun-Rewards respektieren ebenfalls das erhöhte Spaßmaximum.

Neu im Shop: Karotte, Brot, Kuchen, Kakao, Energie-Trank, Feder-Spielzeug, Drachen-Puzzle, Plüschtier, Herzbonbon, Kleines Geschenk sowie permanente Upgrades (Goldener Apfel, Energiekristall, Magischer Spielball, Herz-Kristall, Goldener Futternapf, Luxus-Drachenbett und Spielzeugkiste).
