# Architektur von Würzburg 3D

## Ziel und Umfang

Die Anwendung stellt das gesamte Stadtgebiet Würzburg als begehbares WebGL-Modell dar. Sie lädt keine vorab zugeschnittene Demo, sondern streamt Vektor-, Raster- und Höhenkacheln für den jeweils sichtbaren Ausschnitt. Dadurch sind Altstadt, Stadtteile und Außenbereiche mit derselben Datenpipeline erreichbar.

## Datenquellen

| Ebene | Quelle | Verwendung |
| --- | --- | --- |
| Gebäude, Straßen, Wasser, Grünflächen, Grenzen und Beschriftungen | OpenStreetMap über OpenFreeMap/OpenMapTiles | Weltweite Vektorkacheln; `render_height` und `render_min_height` für Gebäude-Extrusionen |
| Luftbilder | Bayerische Vermessungsverwaltung, DOP20 RGB über WMS | Zuschaltbarer Orthophoto-Layer mit 20 cm Bodenauflösung |
| Gelände | AWS Open Data Terrain Tiles im Terrarium-Format | Sichtbares 3D-Gelände und Fallback für die Kamera-Höhe |
| Beobachterhöhe | Bayerischer Höhendienst V1 auf Basis DGM1 | Geländehöhe für den Walk-Modus in DHHN2016 |
| Straßenfotos | Mapillary API v4 und `mly1_public`-Vektorkacheln | Abdeckungslayer, Bildsuche in der Umgebung und Fotoanzeige |
| Sehenswürdigkeiten | Wikimedia Commons | Lizenzgeprüfte Innenfotos und ein 360°-Panorama für schematische Foto-Raummodelle |
| Ortssuche | Nominatim/OpenStreetMap | Begrenzte Suche mit Schwerpunkt Würzburg |

Die Stadt wird nicht vollständig auf einmal in den Browser geladen. MapLibre fordert nur sichtbare Kacheln und Detailstufen an. Das vermeidet Overpass-Limits und ermöglicht die Abdeckung des gesamten Stadtgebiets.

## Kartenanwendung

- Vite, TypeScript und MapLibre GL JS ohne serverseitige Laufzeitabhängigkeit.
- Zwei Kameramodi: freie Orbit-Ansicht und First-Person-Walk-Modus mit `calculateCameraOptionsFromTo`.
- WASD oder Pfeiltasten zur Bewegung, Maus oder Touch zur Blickrichtung, Shift zum schnelleren Gehen.
- Die Kamera folgt im Walk-Modus der Geländehöhe plus Augenhöhe. Der bayerische Höhendienst wird gedrosselt und mit einem lokalen Cache abgefragt; Terrain-Tiles dienen als Fallback.
- Layer-Schalter für Gebäude, Gelände, bayerische Luftbilder, Sehenswürdigkeiten und Mapillary.
- Mapillary-Token optional über `VITE_MAPILLARY_TOKEN` oder eine Sitzungseingabe. Eingaben werden nur in `sessionStorage` gehalten und nicht committed. Entitätsanfragen verwenden den `Authorization`-Header.
- Deutschsprachige Oberfläche mit Statusmeldungen, Koordinaten, Höhe, Tastaturhilfe und Datenattribution.

## Begehbare Foto-Raummodelle

Three.js rendert separate Innenraumszenen, die bei Bedarf per dynamischem Import geladen werden. Die Residenz besteht aus vier verbundenen Sälen mit Türdurchgängen, der Dom aus einem Mittelschiff mit Säulen, Sitzreihen und Altarraum, die Marienkirche aus einem runden Zentralbau. Eine achsenweise Kollisionsprüfung ermöglicht gleitende Bewegung an Wänden und Möbeln.

Die Commons-Fotos werden als Texturen auf gerahmten Wandelementen angezeigt. Nähe und Klick zeigen Titel, Urheber, Lizenz und Originaldatei. Das Marienberg-Panorama nutzt eine UV-kartierte Sphäre und kann mit `P` oder über die Schaltfläche ein- und ausgeblendet werden. Beim Verlassen werden Geometrien, Materialien, Texturen und der WebGL-Kontext freigegeben.

Diese Modelle sind bewusst als **schematische Rekonstruktionen** gekennzeichnet. Aus einzelnen Fotos wird keine vollständige Geometrie oder echte Photogrammetrie abgeleitet.

## Grenzen

Gebäudehöhen stammen aus OpenStreetMap beziehungsweise aus den daraus abgeleiteten OpenMapTiles-Feldern. Nicht erfasste Höhen sind Schätzwerte. Die Stadtkarte enthält keine vollständigen Gebäudeinnensichten und ersetzt kein amtliches Vermessungsmodell. Nur die drei dokumentierten Sehenswürdigkeiten besitzen schematische Innenräume. Die Mapillary-Abdeckung hängt von vorhandenen Community-Aufnahmen und einem gültigen API-Token ab. Für eine produktive Nominatim-Nutzung mit vielen Nutzern ist ein eigener Suchdienst erforderlich.

## Qualitätssicherung

Vitest prüft geografische Berechnungen, Kollisionen und Türdurchgänge, Höhenabfragen, Mapillary-Antworten und Token-Handling, Nominatim sowie Foto-Metadaten. TypeScript-Prüfung und Produktions-Build laufen lokal und in GitHub Actions. Playwright prüft in Chromium den Kartenstart, Layer, Innenräume, Panorama und Kamera-Wechsel. Die Vite- und Testserver binden ausschließlich an `127.0.0.1`.
