# Architektur von Würzburg 3D

## Ziel und Umfang

Die Anwendung stellt das gesamte Stadtgebiet Würzburg als begehbares WebGL-Modell dar. Sie lädt keine vorab zugeschnittene Demo, sondern streamt Vektor-, Raster- und Höhenkacheln für den jeweils sichtbaren Ausschnitt. Die administrative Grenze wird zusätzlich aus OSM-Relation 62464 geladen und auf vollständige enthaltene Kartengrenzen geprüft.

## Datenquellen

| Ebene | Quelle | Verwendung |
| --- | --- | --- |
| Gebäude, Straßen, Wasser, Grünflächen, Grenzen und Beschriftungen | OpenStreetMap über OpenFreeMap/OpenMapTiles | Vektorkacheln; `render_height` und `render_min_height` für Gebäude-Extrusionen |
| Verwaltungsgrenze | OSM-Relation 62464 über Overpass | Vollständiges Stadtgebiet, AGS 09663000, rund 87,59 km² |
| Luftbilder | Bayerische Vermessungsverwaltung, DOP20 RGB über WMS | Zuschaltbarer Orthophoto-Layer mit 20 cm Bodenauflösung |
| Gelände | AWS Open Data Terrain Tiles im Terrarium-Format | Sichtbares 3D-Gelände und Fallback für die Kamera-Höhe |
| Beobachterhöhe | Bayerischer Höhendienst V1 auf Basis DGM1 | Geländehöhe für den Walk-Modus in DHHN2016 |
| Personen, Trams, Haltestellen und Bäume | Overpass/OSM, erzeugt durch `scripts/fetch-simulation-data.mjs` | Stadtweit stratifizierte Bewegungs- und Vegetationsdaten |
| Straßenfotos | Mapillary API v4 und `mly1_public`-Vektorkacheln | Abdeckungslayer, Bildsuche in der Umgebung und Fotoanzeige |
| Sehenswürdigkeiten | Wikimedia Commons, Bistum Würzburg und offizielle Ortsinformationen | Lizenzgeprüfte Fotos, historischer Grundriss und schematische Foto-Rundgänge |
| Ortssuche | Nominatim/OpenStreetMap | Begrenzte Suche mit Schwerpunkt Würzburg |

Die Stadt wird nicht vollständig auf einmal in den Browser geladen. MapLibre fordert nur sichtbare Kacheln und Detailstufen an. Das vermeidet Overpass-Limits und ermöglicht die Abdeckung des gesamten Stadtgebiets. Die kleinere Simulationsdatei ist dagegen eine dokumentierte Stichprobe; Details und Grenzen stehen in [simulation.md](simulation.md).

## Kartenanwendung

- Vite, TypeScript und MapLibre GL JS ohne serverseitige Laufzeitabhängigkeit.
- Zwei Kameramodi: freie Orbit-Ansicht und First-Person-Walk-Modus mit `calculateCameraOptionsFromTo`.
- WASD oder Pfeiltasten zur Bewegung, Maus oder Touch zur Blickrichtung, Shift zum schnelleren Gehen.
- Die Kamera folgt im Walk-Modus der Geländehöhe plus Augenhöhe. Der bayerische Höhendienst wird gedrosselt und mit einem lokalen Cache abgefragt; Terrain-Tiles dienen als Fallback.
- Layer-Schalter für Gebäude, Gelände, Stadtgrenze, bayerische Luftbilder, Sehenswürdigkeiten und Mapillary.
- Mapillary-Token optional über `VITE_MAPILLARY_TOKEN` oder eine Sitzungseingabe. Eingaben werden nur in `sessionStorage` gehalten und nicht committed. Entitätsanfragen verwenden den `Authorization`-Header.
- Deutschsprachige Oberfläche mit Statusmeldungen, Koordinaten, Höhe, Tastaturhilfe und Datenattribution.

## Lebende Simulation

`SimulationController` lädt `/data/wuerzburg-simulation.json` und erzeugt GeoJSON-Quellen für Personen, Trams, Linien, Haltestellen, Bäume und Straßenlichter. Die Bewegung wird in Metern entlang der OSM-Pfade berechnet und etwa fünfmal pro Sekunde in `fill-extrusion`- und Symbol-Layer geschrieben.

Personen bestehen aus metrischen Körperteilen und bewegen sich mit 0,8–1,55 m/s. Trams besitzen fünf Sektionen, Fensterband, Türen, Dachaufbauten und Scheinwerfer. Sie halten an projizierten OSM-Stopps und wenden an Endpunkten. Die Fahrzeugauswahl filtert Bestandsfahrzeuge, GT-F-Testfahrzeuge oder eine gemischte Flotte; suspendierte Relationen sind separat schaltbar.

`EnvironmentController` berechnet mit `daylight.ts` einen angenäherten Sonnenstand und steuert Hintergrund, Gebäudefarben, Overlays, Straßenlicht und Fahrzeugscheinwerfer. Ein Canvas zeichnet Wolken, Regen, Schnee und Nebel. Jahreszeiten ändern die prozeduralen Baumkronen. Beim Öffnen eines Innenraums werden beide Controller pausiert.

## Begehbare Foto-Raummodelle

Three.js rendert separate Innenraumszenen, die bei Bedarf per dynamischem Import geladen werden:

- Residenz: vier verbundene Säle mit Türdurchgängen,
- Dom St. Kilian: Mittelschiff mit Säulen, Sitzreihen und Altarraum,
- Marienkirche: runder Zentralbau und separates 360°-Außenpanorama,
- Neumünster: langgestreckter Rundgang mit Vierung und Chor, begleitet vom CC0-Grundriss von 1915 mit Meter-Skala,
- Käppele: runder Zentralraum mit Kuppel nach der offiziellen Raumbeschreibung des Bistums.

Eine achsenweise Kollisionsprüfung ermöglicht gleitende Bewegung an Wänden und Möbeln. Die Commons-Fotos werden als Texturen auf gerahmten Wandelementen angezeigt. Nähe und Klick zeigen Titel, Urheber, Lizenz und Originaldatei. Das Marienberg-Panorama nutzt eine UV-kartierte Sphäre und kann mit `P` oder über die Schaltfläche ein- und ausgeblendet werden. Beim Verlassen werden Geometrien, Materialien, Texturen und der WebGL-Kontext freigegeben.

Diese Modelle sind bewusst als **schematische Rekonstruktionen** gekennzeichnet. Aus einzelnen Fotos wird keine vollständige Geometrie oder echte Photogrammetrie abgeleitet. Das Käppele-Panorama hat fehlende Bildränder und wird deshalb nur als panoramatische Teilansicht, nicht als 360°-Modus angeboten.

Die Ortsliste unterscheidet `walkable` und `exterior-only`. Nur erstere besitzen ein Modell und einen Betreten-Button. Sechs Außenansichten machen fehlende Innenraumdaten ausdrücklich sichtbar.

## Grenzen

Gebäudehöhen stammen aus OpenStreetMap beziehungsweise aus den daraus abgeleiteten OpenMapTiles-Feldern. Nicht erfasste Höhen sind Schätzwerte. Die Stadtkarte enthält keine vollständigen Gebäudeinnensichten und ersetzt kein amtliches Vermessungsmodell. Die Personen-, Baum- und Tram-Anzahl ist aus Darstellungsgründen begrenzt und bildet weder alle Fußwege noch einen vollständigen Fahrplan ab. Fehlende Baumhöhen werden deterministisch geschätzt. Die Mapillary-Abdeckung hängt von Community-Aufnahmen und einem gültigen API-Token ab. Für eine produktive Nominatim-Nutzung mit vielen Nutzern ist ein eigener Suchdienst erforderlich.

## Qualitätssicherung

Vitest prüft geografische Berechnungen, Verwaltungsabdeckung, Kollisionen und Türdurchgänge, Höhenabfragen, Mapillary-Antworten und Token-Handling, Nominatim, Foto-Metadaten und Quellenstatus, metrische Personen-/Tram-Geometrie, Haltelogik sowie Tageslicht. TypeScript-Prüfung und Produktions-Build laufen lokal und in GitHub Actions. Drei Playwright-Tests prüfen in Chromium Kartenstart, Layer, alte und neue Innenräume, Panorama, Kamera-Wechsel, bewegte Agenten, Simulation-Pausen, Fahrzeug- und Linienwahl sowie Umweltkontrollen. Die Vite- und Testserver binden ausschließlich an `127.0.0.1`.
