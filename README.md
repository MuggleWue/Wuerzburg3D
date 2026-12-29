# Würzburg 3D

Eine begehbare 3D-Webkarte für das gesamte Stadtgebiet Würzburg. Die Anwendung kombiniert OpenStreetMap-Gebäude und -Straßen, bayerische Orthophotos und DGM1-Höhen, 3D-Gelände, optional Mapillary-Straßenfotos sowie betretbare Foto-Raummodelle ausgewählter Sehenswürdigkeiten.

## Funktionen

- Stadtweite, gekachelte 3D-Karte statt eines vorab zugeschnittenen Ausschnitts.
- Orbit- und First-Person-Walk-Modus mit Geländehöhe und Augenhöhe.
- Zuschaltbare bayerische DOP20-Luftbilder und 3D-Gelände.
- Ortssuche über Nominatim, begrenzt auf Würzburg.
- Optionale Mapillary-Abdeckung, Einzelbilder und Foto-Suche im Umkreis von 50 Metern.
- Begehbare, schematische Innenräume für die Würzburger Residenz, den Dom St. Kilian und die Marienkirche auf der Festung Marienberg.
- Frei lizenziertes 360°-Luftbildpanorama der Festung Marienberg.
- Urheber- und Lizenzlinks direkt an den Foto-Positionen.

Die Innenräume sind **schematische Foto-Raummodelle mit echter 3D-Geometrie und Kollisionen**, keine photogrammetrisch oder vermessungsgenau rekonstruierten Gebäude.

## Start

Voraussetzungen: Node.js 22.12 oder neuer.

```bash
npm install
npm run dev
```

Die Entwicklungsumgebung läuft ausschließlich lokal unter `http://127.0.0.1:5173`.

## Steuerung

- **Orbit-Modus:** Ziehen zum Drehen, rechte Maustaste oder Strg + Ziehen zum Neigen, Scrollen zum Zoomen.
- **Walk-Modus:** `WASD` oder Pfeiltasten zum Gehen, Maus oder Touch-Ziehen zur Blickrichtung, `Shift` zum schnelleren Gehen.
- `V` wechselt zwischen Orbit- und Walk-Modus, `H` öffnet die Hilfe und `Escape` beendet die Mausbindung.
- **Innenräume:** Unter „Orte“ eine Sehenswürdigkeit auswählen und „Innenraum betreten“ wählen. Dort gelten dieselben Bewegungstasten; `Escape` führt zurück zur Karte.
- `P` wechselt in der Marienkirche zwischen Kirchenraum und 360°-Panorama.
- Über die Layer-Leiste lassen sich Gebäude, Gelände, bayerische DOP20-Luftbilder, Sehenswürdigkeiten und Mapillary ein- und ausschalten.

## Verifikation

```bash
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

Die Unit-Tests decken Geoberechnungen, Kollisionen, Höhenabfragen, Mapillary, Nominatim und Foto-Metadaten ab. Der Playwright-Test prüft Kartenstart, Bayern-Layer, zwei Innenräume, Panorama-Wechsel und Walk-/Orbit-Navigation in Chromium. Für Netzwerke mit HTTP-Proxy kann `PLAYWRIGHT_PROXY` prozesslokal auf die Proxy-URL gesetzt werden; Zugangsdaten werden nicht ins Repository geschrieben.

## Mapillary

Für Mapillary wird ein eigener API-Token aus dem [Mapillary Developer Dashboard](https://www.mapillary.com/dashboard/developers) benötigt. Dieser kann als `VITE_MAPILLARY_TOKEN` in einer lokalen `.env` gesetzt oder nach dem Start nur für die aktuelle Browsersitzung eingegeben werden. Tokens werden nicht ins Repository geschrieben. Auch ein per Vite eingebetteter Token ist für Browser-Nutzer sichtbar; daher sollte ein entsprechend beschränkter Client-Token verwendet werden.

## Daten und Attribution

- © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), bereitgestellt über [OpenFreeMap](https://openfreemap.org/).
- Luftbilder und Höhendienst: Bayerische Vermessungsverwaltung, [Open Data](https://geodaten.bayern.de/opengeodata/).
- Gelände: [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), im Raum Würzburg unter anderem EU-DEM.
- Straßenfotos und Abdeckungsdaten: [Mapillary](https://www.mapillary.com/).
- Innenraumfotos und Panorama: [Wikimedia Commons](https://commons.wikimedia.org/), mit individuellen Lizenzen.
- Ortssuche: [Nominatim](https://nominatim.org/).

Die genauen Nutzungsbedingungen der jeweiligen Dienste bleiben maßgeblich. Details zu Architektur und Datengrenzen stehen in [docs/architecture.md](docs/architecture.md), die vollständige Fotoliste mit Urhebern und Lizenzlinks in [docs/sources.md](docs/sources.md).
