# Quellen und Asset-Herkunft

## Tatsächlich integrierte Texturen

Alle folgenden PBR-Materialien stammen von [ambientCG](https://ambientcg.com/) und stehen unter [Creative Commons CC0 1.0 Universal](https://ambientcg.com/license). Integriert wurden die 1K-JPG-Dateien für Color, NormalGL und Roughness unter `public/textures/`.

| Asset | Verwendung | Quelle |
| --- | --- | --- |
| Plaster001 | Fassaden und Sandstein | https://ambientcg.com/a/Plaster001 |
| RoofingTiles002 | Schiefer- und Domdächer | https://ambientcg.com/a/RoofingTiles002 |
| RoofingTiles006 | Rote Ziegeldächer | https://ambientcg.com/a/RoofingTiles006 |
| PavingStones070 | Straßen, Plätze und Dom-Boden | https://ambientcg.com/a/PavingStones070 |
| Wood066 | Marktstände, Bänke und Deckendetails | https://ambientcg.com/a/Wood066 |
| Ground037 | Wiesen und Marienberg | https://ambientcg.com/a/Ground037 |

Empfohlene ambientCG-Nennung: „Created using the listed assets from ambientCG.com, licensed under the Creative Commons CC0 1.0 Universal License.“ Der vollständige CC0-Text liegt unter [licenses/CC0-1.0-legalcode.txt](licenses/CC0-1.0-legalcode.txt).

## Fotografisch recherchierte Vorbilder

Die folgenden Fotos wurden ausgewertet. Ihre Bilddateien sind **nicht** Bestandteil des Repositories oder der Laufzeit-Anwendung. Gebäude und Fahrzeuge bestehen aus eigener, stark abstrahierter Low-poly-Geometrie.

| Motiv | Erkenntnis für das Modell | Referenz und Lizenz |
| --- | --- | --- |
| WSB GT-N und GT-E | GT-N mit orange-roter Front, silbergrauen Seiten, dunklem Fensterband, Dachgeräten und Stromabnehmer | [Würzburg, GT-N und GT E an der Luitpoldstraße](https://commons.wikimedia.org/wiki/File:W%C3%BCrzburg,_GT-N_und_GT_E_an_der_Luitpoldstra%C3%9Fe.jpeg), Renardo la vulpo, CC0 1.0 |
| Dom-Außenansicht | Zwei schlanke Türme der Schauseite, dunkle Spitzhelme, warmer Sandstein und Rosette | [StKiliansDom Wuerzburg](https://commons.wikimedia.org/wiki/File:StKiliansDom_Wuerzburg.jpg), Michael Seethaler, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Dom-Innenansicht | Helle cremeweiße Wände und Decke, goldener Altarbereich | [Würzburg Dom St. Kilian 9682 HDR](https://commons.wikimedia.org/wiki/File:W%C3%BCrzburg_Dom_St._Kilian_9682_HDR.jpg), Henry Kellner, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| Marktplatz | Historische Fassaden und Platzwirkung als kompakte Interpretation | [Würzburg, Marktplatz 1-002](https://de.wikipedia.org/wiki/Datei:W%C3%BCrzburg,_Marktplatz_1-002.jpg), Tilman2007, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| Straßenbahnen in Würzburg | Weitere Perspektiven und Fahrzeugvarianten | [Wikimedia-Commons-Kategorie](https://commons.wikimedia.org/wiki/Category:Trams_in_W%C3%BCrzburg) |
| Alte Mainbrücke | Brücken- und Figurenmotive | [Wikimedia-Commons-Kategorie](https://commons.wikimedia.org/wiki/Category:Alte_Mainbr%C3%BCcke_in_W%C3%BCrzburg) |
| Weihnachtsmarkt | Marktplatz, Marienkapelle und weihnachtliche Stände als saisonaler Modus | [Stadt Würzburg: Weihnachtsmarkt](https://www.wuerzburg.de/weihnachtsmarkt) |

Die Namen der Fotografen und Lizenzlinks sind hier dokumentiert, weil die Fotos als visuelle Referenz dienten. Es wurden keine fremden 3D-Modelle heruntergeladen oder weiterverbreitet. Die gerundete Startkarten-Koordinate des Marktplatzes stammt aus [Cityseeker: Marktplatz Würzburg](https://cityseeker.com/wuerzburg/671195-marktplatz-w%C3%BCrzburg).

## Straßenbahnen-Daten und Linien

- [WSB-Fahrzeugübersicht](https://www.wuerzburger-strassenbahn.info/schienenfahrzeuge.php): GT-N als niederflurige LHB/Siemens-Generation ab 1996; 20 Fahrzeuge, 730 kW, 76 Sitz- und 78 Stehplätze.
- [Fuhrparkliste WSB](https://www.nahverkehr-franken.de/strassenbahn/wagen_wsb.html): Wagennummern und Baureihenzuordnung.
- [Offizieller WVV-Liniennetzplan](https://www.wvv.de/media-wvv/mobilitaet/dokumente/liniennetz/liniennetz-strassenbahn-wuerzburg.pdf): Linie 1 Sanderau–Stadtmitte–Hauptbahnhof–Grombühl, Linie 4 Sanderau–Hauptbahnhof–Zellerau und Linie 5 Rottenbauer–Heuchelhof–Heidingsfeld–Hauptbahnhof–Grombühl.

Die Zielanzeigen verwenden diese recherchierten Endpunkte. Die befahrbare Gerade ist eine stilisierte Dioramen-Strecke und bildet nicht den realen Linienverlauf ab.

## Fonts

- **DM Sans**, variable Latin-Datei, SIL Open Font License 1.1: [Font-Quelle](https://fonts.google.com/specimen/DM+Sans), [Lizenztext](licenses/DM-Sans-OFL.txt)
- **Manrope**, variable Latin-Datei, SIL Open Font License 1.1: [Font-Quelle](https://fonts.google.com/specimen/Manrope), [Lizenztext](licenses/Manrope-OFL.txt)

Beide WOFF2-Dateien liegen unter `src/assets/fonts/` und werden von Vite lokal gebündelt. Es gibt keine Laufzeit-Abhängigkeit zu Google Fonts.

## Software

- [Three.js](https://threejs.org/), MIT-Lizenz; Lizenztext unter [licenses/Three-MIT.txt](licenses/Three-MIT.txt)
- Vite, TypeScript und Vitest als Entwicklungswerkzeuge

## Laufzeit und Datenschutz

Die gebaute Anwendung lädt Texturen, Fonts, Geometrie und alle übrigen Assets von ihrem eigenen Origin. Es werden keine Analyse-, Tracking- oder externen Font-Dienste geladen.
