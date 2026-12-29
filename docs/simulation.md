# Stadtabdeckung und lebende Simulation

## Verwaltungsgebiet und Kartenabdeckung

Die Stadtgrenze wird aus der OpenStreetMap-Relation **62464** erzeugt. Geprüft werden `admin_level=6`, die amtliche Gemeindekennzahl **09663000** und ein geschlossener Außenring. Die berechnete Fläche beträgt rund **87,59 km²**.

`public/data/wuerzburg-boundary.json` enthält die Grenze als GeoJSON. `src/data/generated/coverage.json` speichert unter anderem:

- geografische Grenzen des Verwaltungsgebiets,
- die konfigurierten Kartengrenzen `[[9.68, 49.65], [10.12, 49.91]]`,
- den Nachweis, dass die komplette Stadtgrenze innerhalb dieser Kartengrenzen liegt,
- Anzahl der Tram-Relationen, Footways und Bäume.

Die Basiskarte streamt OpenFreeMap-, Gelände- und optional bayerische Bildkacheln für das ganze Gebiet. Sie ist nicht auf die Altstadt oder einen rechteckigen Demo-Ausschnitt begrenzt. Die Oberfläche meldet nach dem Laden: **„Gesamtes Stadtgebiet · 87,59 km² ✓“**.

## Erzeugung der OSM-Daten

```bash
NODE_USE_ENV_PROXY=1 npm run data:fetch
```

Das Skript `scripts/fetch-simulation-data.mjs` fragt Overpass mit `rel(62464); map_to_area -> .a;` ab und schreibt die GeoJSON-/JSON-Dateien atomar neu. Generierte Dateien werden nicht von Hand bearbeitet. Die Daten stehen unter der **ODbL 1.0**, © OpenStreetMap-Mitwirkende; siehe `public/data/LICENSE.md`.

Die Simulation lädt derzeit:

- 13 Tram-Relationen mit durchgehenden Geometrien und geordneten Haltestellen,
- 1.000 Footways/Pfade mit mindestens 20 m Länge,
- 600 Bäume.

Für flüssige Browser-Darstellung ist dies eine **stadtweit stratifizierte Stichprobe**, keine gleichzeitige Simulation jeder OSM-Kante: 550 Wege innerhalb und 450 außerhalb eines 3-km-Radius um das Zentrum sowie 300 Bäume in jedem Bereich werden gleichmäßig ausgewählt. Die zugrunde liegende Stadtkarte bleibt vollständig.

## Personen und Maßstab

- 120 deterministisch erzeugte Personen verteilen sich auf die ausgewählten echten OSM-Footways.
- Gehgeschwindigkeit: **0,8–1,55 m/s**.
- Körpergröße: etwa **1,52–1,87 m** durch einen Skalierungsfaktor von 0,88–1,08 auf ein 1,73-m-Modell.
- Beine, Rumpf, Arme und Kopf werden als separate metrische Extrusionen bewegt; an Wegenden wird die Richtung umgekehrt.

Bäume verwenden ein getaggtes `height`, sofern es zwischen 2 und 40 m liegt. Fehlende Höhen werden deterministisch mit 5,5–9,7 m geschätzt und sind deshalb keine Vermessungsangaben.

## Trams und aktueller Betriebsstand

Die Fahrzeuge folgen den Geometrien der OSM-Routenrelationen, nicht nachträglich gezeichneten Demo-Linien. Haltestellen werden entlang des Pfads projiziert und in Fahrtreihenfolge angefahren. Die Simulation bildet **einen Zug pro Relation**, aber keinen vollständigen WVV-Fahrplan ab.

Recherche- und Datenstand: **29. Dezember 2026**.

- Regulär aktiv dargestellt: **4, 5, 53 und 54**.
- Suspendiert und nur optional einblendbar: **1 und 3** in den geladenen Relationen; Linie **2** hat keine aktive Relation im Datensatz und wird nicht erfunden.
- Der **GT-F** ist in der Mixed-Ansicht ausdrücklich als **Testfahrzeug** gekennzeichnet. Er wird nicht als etablierter regulärer Betrieb ausgegeben.

Quellen: [WVV-Straßenbahn](https://www.wvv.de/mobil-b2c/strassenbahn-wuerzburg/), [WVV-Neue Straßenbahnen](https://www.wvv.de/neuestrabas/), [Liniennetz und Fahrzeugchronik](https://www.wuerzburger-strassenbahn.info/liniennetz.php), [OSM-Wiki Würzburg/ÖPNV](https://wiki.openstreetmap.org/wiki/W%C3%BCrzburg/%C3%96PNV).

### Fahrzeugmaße und Erscheinung

| Typ | Länge | Breite | Höhe | Darstellung |
| --- | ---: | ---: | ---: | --- |
| GT-N | 28,810 m | 2,400 m | 3,475 m | fünf Teile, helles Körperweiß, hellblaue untere Seiten, dunkles Fensterband, Dachgeräte |
| GT-F | 36,000 m | 2,400 m | 3,500 m | fünf Teile, Weiß und Magenta, dunkle Front und durchgehendes Fensterband |

Fahrzeugquellen: [GT-N](https://www.wuerzburger-strassenbahn.info/gtn.php) und [GT-F](https://www.wuerzburger-strassenbahn.info/gtf.php). Die GT-F-Techniktabelle nennt 3.500 mm; ein separater Gestaltungstext nennt 3.650 mm. Die Anwendung verwendet den Tabellenwert und dokumentiert den Widerspruch, statt ihn zu verstecken.

Die Geschwindigkeit liegt bei 8,5–11,8 m/s und damit unter der derzeitigen Begrenzung von 60 km/h. Haltezeiten betragen 4–7 Sekunden, an Endpunkten 8 Sekunden.

## Tageszeit, Jahreszeiten und Wetter

`src/environment/daylight.ts` berechnet eine astronomische Näherung für den Breitengrad Würzburgs mit repräsentativen Tagen für Frühling, Sommer, Herbst und Winter. Daraus entstehen Sonnenstand, Dämmerung, ungefähre Aufgangs-/Untergangszeiten und ein weicher Tag/Nacht-Faktor. Es ist keine minutengenaue Ephemeride.

- Automatik standardmäßig **4 simulierte Minuten pro realer Sekunde**; manuell sind 1–30 einstellbar.
- Jahreszeiten verändern Baumkronen und einen dezenten Farboverlay.
- Klar, Wolken, Regen, Schnee und Nebel werden auf einem lokalen Canvas dargestellt.
- Nachts werden Gebäude- und Hintergrundfarben abgedunkelt; Straßenlichter sowie Tram-Scheinwerfer werden eingeblendet.
- Wetter ist eine visuelle Darstellung, keine physikalische Niederschlags- oder Straßenzustandssimulation.

Beim Öffnen eines Innenraums pausieren Stadt- und Umweltsimulation; beim Zurückkehren laufen sie weiter.

## Prüfungen

`tests/coverage.test.ts` prüft Relation, Verwaltungsstufe, AGS, Fläche, Kartengrenzen, stadtweite Stichproben und Tram-Relationen. `tests/simulation.test.ts` prüft metrische Rechtecke, Pfadabtastung, Personenhöhe, Fahrzeugmaße, aktive Linien, Haltelogik und Jahreszeiten. `tests/daylight.test.ts` prüft Zeitumbruch, Tag/Nacht und unterschiedliche Tageslängen. Playwright prüft Bewegung, Pausieren, Fahrzeugwahl, suspendierte Linien, manuelle Tageszeit, Jahreszeiten und Wetter in Chromium.
