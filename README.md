# Würzburg 3D

Eine begehbare 3D-Webkarte für das gesamte Stadtgebiet Würzburg. Die Anwendung kombiniert OpenStreetMap-Gebäude und -Straßen, bayerische Orthophotos und DGM1-Höhen, 3D-Gelände sowie optional Mapillary-Straßenfotos.

## Start

Voraussetzungen: Node.js 22.12 oder neuer.

```bash
npm install
npm run dev
```

Die Entwicklungsumgebung läuft unter `http://127.0.0.1:5173`.

```bash
npm run typecheck
npm test
npm run build
npm run preview
```

## Steuerung

- **Orbit-Modus:** ziehen zum Drehen, rechte Maustaste oder Strg + Ziehen zum Neigen, Scrollen zum Zoomen.
- **Walk-Modus:** `WASD` oder Pfeiltasten zum Gehen, Maus zur Blickrichtung, `Shift` zum schnelleren Gehen.
- `V` wechselt zwischen Orbit- und Walk-Modus, `H` öffnet die Hilfe und `Escape` beendet die Mausbindung.
- Über die Layer-Leiste lassen sich Gebäude, Gelände, bayerische DOP20-Luftbilder und Mapillary ein- und ausschalten.

## Mapillary

Für Mapillary wird ein eigener API-Token aus dem [Mapillary Developer Dashboard](https://www.mapillary.com/dashboard/developers) benötigt. Dieser kann als `VITE_MAPILLARY_TOKEN` in einer lokalen `.env` gesetzt oder nach dem Start nur für die aktuelle Browsersitzung eingegeben werden. Tokens werden nicht ins Repository geschrieben. Auch ein per Vite eingebetteter Token ist für Browser-Nutzer sichtbar; daher sollte ein entsprechend beschränkter Client-Token verwendet werden.

## Daten und Attribution

- © [OpenStreetMap-Mitwirkende](https://www.openstreetmap.org/copyright), bereitgestellt über [OpenFreeMap](https://openfreemap.org/).
- Luftbilder und Höhendienst: Bayerische Vermessungsverwaltung, [Open Data](https://geodaten.bayern.de/opengeodata/).
- Gelände: [AWS Open Data Terrain Tiles](https://registry.opendata.aws/terrain-tiles/), im Raum Würzburg unter anderem EU-DEM.
- Fotos und Abdeckungsdaten: [Mapillary](https://www.mapillary.com/).
- Ortssuche: [Nominatim](https://nominatim.org/).

Die genauen Nutzungsbedingungen der jeweiligen Dienste bleiben maßgeblich. Details zur Architektur und zu Datengrenzen stehen in [docs/architecture.md](docs/architecture.md).
