# Architektur von Würzburg 3D

## Ziel und Umfang

Die Anwendung stellt das gesamte Stadtgebiet Würzburg als begehbares WebGL-Modell dar. Sie lädt keine vorab zugeschnittene Demo, sondern streamt Vektor-, Raster- und Höhenkacheln für den jeweils sichtbaren Ausschnitt. dadurch sind Altstadt, Stadtteile und Außenbereiche mit demselben Datenpipeline erreichbar.

## Datenquellen

| Ebene | Quelle | Verwendung |
| --- | --- | --- |
| Gebäude, Straßen, Wasser, Grünflächen, Grenzen und Beschriftungen | OpenStreetMap über OpenFreeMap/OpenMapTiles | Weltweite Vektorkacheln; `render_height` und `render_min_height` für Gebäude-Extrusionen |
| Luftbilder | Bayerische Vermessungsverwaltung, DOP20 RGB über WMS | Zuschaltbarer Orthophoto-Layer mit 20 cm Bodenauflösung |
| Gelände | AWS Open Data Terrain Tiles im Terrarium-Format | Sichtbares 3D-Gelände und Fallback für die Kamera-Höhe |
| Beobachterhöhe | Bayerischer Höhendienst V1 auf Basis DGM1 | Genaue Geländehöhe für den Walk-Modus in DHHN2016 |
| Straßenfotos | Mapillary API v4 und `mly1_public`-Vektorkacheln | Abdeckungslayer, Bildsuche in der Umgebung und Fotoanzeige |
| Ortssuche | Nominatim/OpenStreetMap | Begrenzte Suche mit Schwerpunkt Würzburg |

Die Stadt wird nicht vollständig auf einmal in den Browser geladen. MapLibre fordert nur sichtbare Kacheln und Detailstufen an. Das vermeidet Overpass-Limits und ermöglicht die Abdeckung des gesamten Stadtgebiets.

## Anwendung

- Vite, TypeScript und MapLibre GL JS ohne serverseitige Laufzeitabhängigkeit.
- Zwei Kameramodi: freie Orbit-Ansicht und First-Person-Walk-Modus mit `freeCamera`.
- WASD oder Pfeiltasten zur Bewegung, Maus zur Blickrichtung, Shift zum schnelleren Gehen.
- Die Kamera folgt im Walk-Modus der Geländehöhe plus Augenhöhe. Der bayerische Höhendienst wird gedrosselt und mit einem lokalen Cache abgefragt; Terrain-Tiles dienen als Fallback.
- Layer-Schalter für Gebäude, Gelände, bayerische Luftbilder und Mapillary.
- Mapillary-Token optional über `VITE_MAPILLARY_TOKEN` oder eine Sitzungs-eingabe. Eingaben werden nur in `sessionStorage` gehalten und nicht committed.
- Deutschsprachige Oberfläche mit Statusmeldungen, Koordinaten, Höhe, Tastaturhilfe und Datenattribution.

## Grenzen

Gebäudehöhen stammen aus OpenStreetMap beziehungsweise aus den daraus abgeleiteten OpenMapTiles-Feldern. Nicht erfasste Höhen sind Schätzwerte. Das Modell enthält keine Gebäudeinnensichten und ersetzt kein amtliches Vermessungsmodell. Die Mapillary-Abdeckung hängt von vorhandenen Community-Aufnahmen und einem gültigen API-Token ab. Für eine produktive Nominatim-Nutzung mit vielen Nutzern ist ein eigener Suchdienst erforderlich.

## Qualitätssicherung

Unit-Tests prüfen geografische Berechnungen, Höhensammlung, Layer-Zustände und den Umgang mit Mapillary-Antworten und Tokens. TypeScript-Prüfung und Produktions-Build sind Teil des Verifikationsworkflows. Die Vite-Server binden standardmäßig ausschließlich an `127.0.0.1`.
