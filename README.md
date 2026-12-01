# 🐉 Virtual Pet – Drachi

Ein kleines, selbst gehostetes virtuelles Haustier, das seinen eigenen Alltag erlebt.

**Drachi** ist ein browserbasiertes Virtual-Pet-Projekt, bei dem es darum geht, sich um einen kleinen Drachen zu kümmern, mit ihm zu spielen, ihn zu füttern und sein Zuhause in Ordnung zu halten.

Das Projekt wird selbst gehostet und kombiniert einfache Spielmechaniken, persistente Speicherung und eine kleine, liebevoll gestaltete Spielwelt.

---

## ✨ Features

### 🐲 Drachi & Pflege
- Individueller Name für Drachi
- Hunger, Energie, Spaß und Zuneigung
- Langfristige Verbundenheit
- Füttern, Streicheln und Spielen
- Schlafen und Erholen
- Zeitabhängige Entwicklung der Bedürfnisse
- Eigenständige Berechnung der Statuswerte auf dem Server

### 🥕 Items & Shop
- Verschiedene Nahrungsmittel und Spielzeuge
- Items mit unterschiedlichen Auswirkungen auf Drachis Bedürfnisse
- Inventar zum Aufbewahren und Verwenden gekaufter Items
- Shop mit Drachentalern (DT)
- Permanente Upgrades zur Erweiterung der maximalen Statuswerte
- Erweiterbarer Item-Katalog

### 🪙 Drachentaler
Drachentaler können durch verschiedene Aktivitäten verdient werden.

- Minispiele
- Tagesbonus
- Pflege und Interaktionen mit Drachi
- Weitere Belohnungsmöglichkeiten

### 🎮 Minispiele
Aktuell stehen verschiedene Minispiele zur Verfügung, mit denen Drachentaler und weitere Belohnungen verdient werden können.

- Blasenfangen
- Memory

Die Belohnungen und Spielabläufe werden serverseitig verarbeitet.

### 🧹 Habitat
Drachi lebt in seinem eigenen Habitat, das sich im Laufe der Zeit verändern kann.

- Verschmutzung abhängig von verschiedenen Aktionen
- Unterschiedliche Verschmutzungsstufen
- Habitat reinigen
- Futtertrog mit eigener Kapazität
- Visuelle Darstellung von Verschmutzungen

### 🌅 Tageszeit
Drachis Habitat orientiert sich an der Tageszeit.

- Sonnenaufgang
- Tag
- Sonnenuntergang
- Nacht
- Mond und Sterne bei Nacht
- Standortbestimmung über Browserfreigabe oder manuelle Stadteingabe

Die Tageszeiten orientieren sich am gewählten Standort.

---

## 🛠️ Technologie

- **Python**
- **FastAPI**
- **JavaScript**
- **HTML5**
- **CSS3**
- **SQLite**

Spielwerte, Aktionen und wichtige Spielmechaniken werden serverseitig verarbeitet und gespeichert.

---

## 🚀 Installation

### Voraussetzungen

- Python 3.11 oder neuer
- Git (optional)
- Windows, Linux oder ein anderes System mit Python-Unterstützung

### Repository klonen

```bash
git clone <REPOSITORY-URL>
cd VirtualPet
```

### Virtuelle Umgebung erstellen

```powershell
python -m venv .venv
```

### Virtuelle Umgebung aktivieren

Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Linux:

```bash
source .venv/bin/activate
```

### Abhängigkeiten installieren

```bash
pip install -r requirements-dev.txt
```

### Spiel starten

```bash
python run.py
```

Anschließend ist das Spiel normalerweise unter folgender Adresse erreichbar:

http://localhost:8000

---

## 📁 Projekt

Virtual Pet ist ein privates Entwicklungsprojekt und wird kontinuierlich erweitert.

Neue Items, Spielmechaniken und Verbesserungen am Habitat werden nach und nach ergänzt.

---

🐉 **Pass gut auf Drachi auf!**
