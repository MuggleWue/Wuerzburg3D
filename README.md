# Würzburg 3D

Ein begehbares, stilisiertes Würzburg-Stadtmodell mit Three.js, TypeScript und Vite. Die Anwendung läuft vollständig im Browser; Texturen und Fonts werden lokal ausgeliefert.

## Starten

```bash
npm install
npm run dev
```

Die Entwicklungsumgebung ist standardmäßig nur unter `http://127.0.0.1:5173` erreichbar.

```bash
npm run build     # TypeScript-Prüfung und Produktions-Build nach dist/
npm run preview   # Produktions-Build lokal prüfen
npm test          # Kollisions- und Bewegungstests
```

## Enthalten

- Dichte Altstadt mit lokal texturierten Fassaden, Satteldächern, Fenstern, Türen, Schornsteinen und Pflaster
- First-Person-Steuerung mit Pointer Lock, Wandkollisionen, Gleiten an Hindernissen und dynamischen Straßenbahnen-Kollisionen
- Begehbarer Dom St. Kilian mit offenem Portal, Mittelgang, Bänken, Säulen und Altar
- Begehbare Marienkapelle, Marktplatz, Falkenhaus, Rathaus, Residenz, Alte Mainbrücke und Festung Marienberg
- Wochenmarkt und per `M` umschaltbarer Weihnachtsmarkt mit zusätzlichen Ständen, Lichterketten, Weihnachtsbaum und Schnee
- 52 animierte Passanten sowie Marktverkäufer
- Drei fahrende GT-N-Straßenbahnen nach fotografischem WSB-Vorbild, mit Gleisen, Oberleitung und Zielanzeigen für die Linien 1, 4 und 5
- Bewegte Wolken, Vögel, Tag-/Abend-/Nachtwechsel und frei nach oben bewegbarer Kamera-Blick
- Minimap, Ortsanzeige und begehbare Wegziele statt Teleportation
- Automatische Grafikreduktion für dauerhaft langsame Geräte

## Steuerung

| Eingabe | Funktion |
| --- | --- |
| `W A S D` oder Pfeiltasten | Gehen |
| Maus | Umsehen, auch nach oben |
| `Shift` | Schneller gehen |
| `M` | Wochenmarkt / Weihnachtsmarkt |
| `T` | Wegziel auswählen |
| `Esc` | Pause bzw. Dialog schließen |
| HUD-Sonnenbutton | Tag, Abend und Nacht wechseln |

## Wichtiger Umfang

Dies ist eine eigenständige Low-poly-Interpretation und **keine vermessungsgenaue oder vollständige Kopie Würzburgs**. Gebäudegrundrisse, Straßenverlauf und die gerade Straßenbahnstrecke sind für eine kompakte Erkundung arrangiert. Die Fahrzeugmodelle und Wahrzeichen sind eigene Geometrie nach recherchierten Fotos und Fahrzeugdaten; externe Foto- oder Modelldateien werden nicht ungefragt weiterverbreitet.

Die verwendeten Quellen, Lizenzen und die Trennung zwischen integrierten Assets und bloßem Fotoreferenzmaterial stehen in [docs/SOURCES.md](docs/SOURCES.md).

## Prüfung

- `npm test`: 9 Tests für Gebäudekollisionen, Gleiten, Dom-Durchgang, deaktivierbare Marktstände, Straßenbahnen, Weltgrenzen und gemischte Geometrie-Batches
- `npm run build`: strikter TypeScript-Check und Vite-Produktions-Build
- Lokale Chromium/Playwright-Prüfung: Start, Pointer Lock, Marktwechsel, Wegziele, Himmel, Dom-Innenraum und Straßenbahn ohne JavaScript-Fehler oder externe Requests
- Browser-Assertions mit festen 60-Hz-Schritten: Hauswand blockiert, Dom-Eingang und Mittelgang passierbar, Mainbrücke passierbar, Main blockiert

## Projektstruktur

- `src/game/`: Spielersteuerung und räumliche Kollisionen
- `src/world/`: Stadt, Wahrzeichen, Materialien, Markt, Passanten, Straßenbahnen und Himmel
- `src/ui/`: Minimap
- `src/assets/fonts/`: lokal gebündelte variable Fonts
- `public/textures/`: lokale ambientCG-PBR-Texturen
- `tests/`: Vitest-Tests
- `docs/`: Quellen und Lizenztexte
