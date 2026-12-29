# Würzburg 3D

Eine begehbare 3D-Webkarte für das gesamte Stadtgebiet Würzburg. Die Anwendung kombiniert OpenStreetMap-Gebäude und -Straßen, bayerische Orthophotos und DGM1-Höhen, 3D-Gelände, optional Mapillary-Straßenfotos, eine lebende Stadtsimulation und quellenbasierte Foto-Rundgänge.

## Funktionen

- Stadtweite, gekachelte 3D-Karte mit nachgewiesener Verwaltungsgrenze: OSM-Relation 62464, AGS 09663000, rund 87,59 km².
- Orbit- und First-Person-Walk-Modus mit Geländehöhe und Augenhöhe.
- Zuschaltbare bayerische DOP20-Luftbilder, 3D-Gelände und Stadtgrenze.
- 120 Personen auf echten OSM-Footways sowie Trams auf 13 OSM-Routenrelationen mit geordneten Haltestellen.
- Metrische, wiedererkennbare GT-N- und GT-F-Fahrzeugmodelle; suspendierte Linien und GT-F-Testbetrieb sind ausdrücklich gekennzeichnet.
- Automatischer oder manueller Tag/Nacht-Wechsel, vier Jahreszeiten sowie Klar, Wolken, Regen, Schnee und Nebel.
- Ortssuche über Nominatim, begrenzt auf Würzburg.
- Optionale Mapillary-Abdeckung, Einzelbilder und Foto-Suche im Umkreis von 50 Metern.
- Elf Sehenswürdigkeiten: fünf begehbare schematische Foto-Rundgänge und sechs ausdrücklich gekennzeichnete Außenansichten.
- Begehbare Rundgänge für Würzburger Residenz, Dom St. Kilian, Marienkirche, Neumünster und Käppele.
- Frei lizenziertes 360°-Luftbildpanorama der Festung Marienberg; das Käppele-Teilpanorama wird nicht fälschlich als vollständige 360°-Abdeckung ausgegeben.
- Quellen-, Urheber- und Lizenzlinks in den Ortsdetails und direkt an den Foto-Positionen.

Die Innenräume sind **schematische Foto-Raummodelle mit echter 3D-Geometrie und Kollisionen**, keine photogrammetrisch oder vermessungsgenau rekonstruierten Gebäude. Orte ohne ausreichende offene Innenraumdaten bleiben Außenansichten.

## Start

Voraussetzungen: Node.js 22.12 oder neuer.

```bash
npm ci
npm run dev
```

Die Entwicklungsumgebung läuft ausschließlich lokal unter `http://127.0.0.1:5173`.

## Steuerung

- **Orbit-Modus:** Ziehen zum Drehen, rechte Maustaste oder Strg + Ziehen zum Neigen, Scrollen zum Zoomen.
- **Walk-Modus:** `WASD` oder Pfeiltasten zum Gehen, Maus oder Touch-Ziehen zur Blickrichtung, `Shift` zum schnelleren Gehen.
- `V` wechselt zwischen Orbit- und Walk-Modus, `H` öffnet die Hilfe und `Escape` beendet die Mausbindung.
- **Stadt:** Simulation ein-/ausschalten, GT-N/GT-F/Mixed-Fahrzeugauswahl und suspendierte Relationen umschalten.
- **Zeit & Wetter:** Uhrzeit manuell setzen oder Automatik aktivieren, Zeitraffer, Jahreszeit und Wetter wählen.
- **Orte:** Einen Ort auswählen. Bei fünf Orten ist „Raumrundgang betreten“ verfügbar; bei sechs Orten erscheint bewusst nur die Außenansicht. Dort gelten dieselben Bewegungstasten; `Escape` führt zurück zur Karte.
- `P` wechselt ausschließlich in der Marienkirche zwischen Kirchenraum und vollständigem 360°-Panorama.
- Über die Layer-Leiste lassen sich Gebäude, Gelände, Stadtgrenze, bayerische DOP20-Luftbilder, Sehenswürdigkeiten und Mapillary ein- und ausschalten.

Stadt- und Umweltsimulation pausieren während eines Innenraum-Rundgangs.

## Verifikation

```bash
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Die Unit-Tests decken Geoberechnungen, Verwaltungsabdeckung, Kollisionen, Höhenabfragen, Mapillary, Nominatim, Foto-Metadaten, metrische Simulation und Tageslicht ab. Drei Playwright-Tests prüfen Kartenstart, Layer, bestehende und neue Innenräume, Panorama, Walk-/Orbit-Navigation, bewegte Agenten, Fahrzeug- und Linienwahl sowie Tageszeit, Jahreszeiten und Wetter in Chromium. Für Netzwerke mit HTTP-Proxy kann `PLAYWRIGHT_PROXY` prozesslokal gesetzt werden; Zugangsdaten werden nicht ins Repository geschrieben.

## Mapillary

Für Mapillary wird ein eigener API-Token aus dem [Mapillary Developer Dashboard](https://www.mapillary.com/dashboard/developers) benötigt. Dieser kann als `VITE_MAPILLARY_TOKEN` in einer lokalen `.env` gesetzt oder nach dem Start nur für die aktuelle Browsersitzung eingegeben werden. Tokens werden nicht ins Repository geschrieben. Auch ein per Vite eingebetteter Token ist für Browser-Nutzer sichtbar; daher sollte ein entsprechend beschränkter Client-Token verwendet werden.

## Daten und Attribution

- © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), bereitgestellt über [OpenFreeMap](https://openfreemap.org/); Simulationsdaten unter ODbL 1.0.
- Luftbilder und Höhendienst: Bayerische Vermessungsverwaltung, [Open Data](https://geodaten.bayern.de/opengeodata/).
- Gelände: [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), im Raum Würzburg unter anderem EU-DEM.
- Straßenfotos und Abdeckungsdaten: [Mapillary](https://www.mapillary.com/).
- Innenraumfotos, Außenfotos, Grundriss und Panorama: [Wikimedia Commons](https://commons.wikimedia.org/), mit individuellen Lizenzen.
- Ortssuche: [Nominatim](https://nominatim.org/).

Die genauen Nutzungsbedingungen der jeweiligen Dienste bleiben maßgeblich. Details stehen in [docs/architecture.md](docs/architecture.md), [docs/simulation.md](docs/simulation.md) und der vollständigen Fotoliste mit Urhebern und Lizenzlinks in [docs/sources.md](docs/sources.md).
