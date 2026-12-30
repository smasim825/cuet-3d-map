# Measurements and how far to trust them

Made by `npm run validate`. Do not edit by hand.

## Coordinates

| | |
|---|---|
| Reference point | 22.46009 N, 91.97108 E (WGS84), centre of the CUET Main Gate |
| World origin | the same point: x = 0, z = 0, y = 0 at the gate's ground level |
| Orientation | +x east, +y up, -z true north |
| Scale | 1 unit = 1 metre |
| Conversion | `fromLatLon` / `toLatLon` in `src/data/geo.js`: metres per degree of the WGS84 ellipsoid at the reference point |
| Check | against UTM zone 46N (EPSG:32646, corrected for its scale and grid north): at most 0.02 m apart anywhere on campus |

The position of the reference point itself comes from satellite imagery. Image providers differ there by 1 to 4 m, so absolute positions are no better than that.

## Building footprints

Length and width are those of the smallest rectangle around the outline, in ground metres computed through UTM 46N. "Overlap" is shared area divided by joint area.
OSM outlines are themselves traced from imagery, so agreement means two tracings agree, not that anybody measured the building. Nothing here was surveyed.

- **high**: traced from satellite imagery, and OSM independently agrees (overlap at least 0.7, sides within 12%)
- **medium**: taken from OSM only, or satellite tracing and OSM differ somewhat
- **low**: nothing to compare it with, or an overlap below 0.5 (OSM often draws several blocks as one)

All building **heights** are estimates from storey counts in the photographs and typical storey heights.

| Building | Source | Layout (m) | OSM (m) | Centre apart (m) | Overlap | Confidence | Status |
|---|---|---|---|---|---|---|---|
| Sonali Bank PLC (sonaliBank) | osm | 20.8 x 6.7 | 31.7 x 7.0 | 5.6 | 0.64 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| CUET Post Office (postOffice) | osm | 10.0 x 7.0 | 31.7 x 7.0 | 10.7 | 0.32 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| PME Building (pmeBuilding) | satellite | 87.3 x 37.1 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Shah Hall Extension (west shed) (shahHallExtA) | satellite | 20.8 x 17.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Shah Hall Extension (shahHallExtB) | satellite | 49.7 x 13.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Bangabandhu Hall Extension (hallExtension) | satellite | 19.7 x 8.8 | - | - | - | low | estimated: one source, no OSM outline to check against |
| ICT Division (ictDivision) | satellite | 17.2 x 8.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Incubator service building (incubatorPlant) | satellite | 7.2 x 4.9 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Shops opposite the gate (shops) | satellite | 23.3 x 7.4 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Bus stop shops (busShelter) | osm | 14.4 x 6.0 | 13.9 x 9.3 | 1.1 | 0.73 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Five-storey building south of the highway (roadsideBlock) | satellite | 20.7 x 10.6 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Imam Gazzali University College (gazzaliNorth) | satellite | 30.9 x 12.4 | 30.4 x 11.0 | 1.7 | 0.74 | medium | estimated: satellite tracing and OSM differ |
| Imam Gazzali University College (gazzaliEast) | osm | 74.9 x 8.8 | 84.9 x 44.5 | 19.6 | 0.57 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| BDSET Training Center wing (westWing) | satellite | 33.6 x 23.8 | - | - | - | low | estimated: one source, no OSM outline to check against |
| West gallery block (inner) (westRearInner) | satellite | 29.5 x 9.2 | - | - | - | low | estimated: one source, no OSM outline to check against |
| West gallery block (outer) (westRearOuter) | satellite | 39.1 x 14.2 | - | - | - | low | estimated: one source, no OSM outline to check against |
| East gallery block (inner) (eastInner) | satellite | 32.3 x 9.8 | - | - | - | low | estimated: one source, no OSM outline to check against |
| East gallery block (outer) (eastOuter) | satellite | 32.2 x 10.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Link between the east blocks (eastLink) | satellite | 7.9 x 4.8 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Annex behind the tower (towerAnnex) | satellite | 32.2 x 20.1 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Incubation Building (oval tower) (incubatorTower) | satellite | 26.3 x 26.3 | - | - | - | low | estimated: one source, no OSM outline to check against |
| CUET Medical Centre (medicalCentre) | satellite | 19.4 x 15.2 | 39.7 x 34.5 | 2.5 | 0.27 | low | estimated: satellite tracing and OSM differ |
| Canteen 1 (canteen1) | osm | 23.0 x 13.1 | 38.4 x 24.8 | 6.0 | 0.58 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Canteen 2 (canteen2) | osm | 25.3 x 9.8 | 24.7 x 9.1 | 0.2 | 0.95 | medium | OSM only: same as its source, not checked independently |
| Canteen 1 (west arm) (canteen1West) | osm | 25.3 x 5.2 | 38.4 x 24.8 | 14.7 | 0.28 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Administrative Building 2 (adminBuilding2) | satellite | 46.1 x 32.4 | 46.2 x 33.0 | 2.3 | 0.85 | high | verified: satellite tracing and OSM agree |
| TSC Building (tscWest) | satellite | 20.6 x 18.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| TSC Building (tscEast) | satellite | 24.6 x 22.6 | 70.7 x 22.6 | 20.6 | 0.39 | low | estimated: satellite tracing and OSM differ |
| East and West Gallery (gallery) | osm | 32.4 x 9.1 | 32.4 x 9.1 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| Pre-Engineering Building (preEngineering) | osm | 90.8 x 24.6 | 90.7 x 25.4 | 0.3 | 0.90 | medium | OSM only: same as its source, not checked independently |
| Old Administration Building (Registrar) (oldAdmin) | osm | 42.7 x 14.7 | 42.6 x 14.9 | 2.1 | 0.74 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Library Annex (round building) (libraryAnnex) | osm | 30.1 x 30.1 | 30.2 x 30.1 | 0.1 | 0.99 | medium | OSM only: same as its source, not checked independently |
| Academic Building 1 (Civil Engineering) (civil) | satellite | 65.0 x 40.2 | 65.0 x 40.2 | 2.5 | 0.92 | high | verified: satellite tracing and OSM agree |
| Academic Building 2 (EEE and Mechanical Engineering) (eme) | osm | 60.6 x 58.5 | 60.6 x 58.4 | 2.5 | 0.90 | medium | OSM only: same as its source, not checked independently |
| ME Workshop (machine shop) (workshop) | osm | 56.5 x 36.5 | 56.5 x 36.5 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| Central Library (new building) (centralLibrary) | osm | 42.1 x 19.1 | 42.1 x 19.1 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| CUET Auditorium (auditorium) | osm | 55.8 x 25.5 | 55.8 x 26.3 | 0.8 | 0.95 | medium | OSM only: same as its source, not checked independently |
| Academic Building 5 (Architecture and URP) (academic5) | osm | 48.6 x 42.3 | 48.5 x 42.3 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| Academic Building 3 (CSE and ETE) (cse) | satellite | 49.9 x 26.1 | 49.6 x 22.8 | 7.9 | 0.50 | medium | estimated: satellite tracing and OSM differ |
| Shamshen Nahar Khan Hall (shamshenNahar) | satellite | 47.8 x 33.6 | 47.7 x 33.6 | 1.5 | 0.92 | high | verified: satellite tracing and OSM agree |
| Taposhi Rabeya Hall (tapashiRabeya) | satellite | 53.6 x 35.6 | 53.3 x 40.3 | 4.5 | 0.63 | medium | estimated: satellite tracing and OSM differ |
| Sufia Kamal Hall (sufiaKamal) | osm | 61.0 x 33.2 | 61.0 x 33.2 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| Muktijoddha Hall (north block) (muktijoddhaNorth) | satellite | 71.5 x 13.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Muktijoddha Hall (south block) (muktijoddhaSouth) | satellite | 72.0 x 12.8 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Muktijoddha Hall (dining and common rooms) (muktijoddhaMiddle) | satellite | 48.0 x 15.4 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Muktijoddha Hall (link) (muktijoddhaLink) | satellite | 32.0 x 6.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Shahid Abu Sayed Hall (abuSayed) | osm | 66.3 x 45.4 | 66.3 x 45.4 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| Curved building under construction (unnamed on the maps) (curvedBuilding) | satellite | 69.5 x 28.7 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Hall under construction north of Sufia Kamal Hall (newHall) | satellite | 64.8 x 62.3 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Teachers' dormitory tower (dormitoryTower) | satellite | 27.0 x 23.0 | - | - | - | low | estimated: one source, no OSM outline to check against |
| Water tower (waterTower) | osm | 11.7 x 11.7 | 12.0 x 11.8 | 0.1 | 0.97 | medium | OSM only: same as its source, not checked independently |
| CUET Central Mosque (mosque) | satellite | 36.0 x 26.2 | 49.0 x 40.9 | 4.3 | 0.46 | low | estimated: satellite tracing and OSM differ |
| CUET Sub-station (substation) | osm | 37.9 x 10.9 | 38.0 x 24.0 | 6.2 | 0.59 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Institute of Earthquake Engineering Research (earthquakeInstitute) | osm | 25.9 x 13.3 | 36.3 x 13.4 | 3.4 | 0.78 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| CUET Canteen 3 (canteen3) | osm | 12.8 x 5.6 | 12.8 x 5.6 | 0.0 | 0.99 | medium | OSM only: same as its source, not checked independently |
| CUET School & College (schoolEast) | osm | 45.2 x 17.6 | 45.2 x 17.6 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |
| CUET School & College (schoolNorth) | osm | 78.5 x 9.4 | 78.5 x 9.4 | 0.2 | 0.98 | medium | OSM only: same as its source, not checked independently |
| Dr. Qudrat-E-Khuda Hall (qkHallNorth) | osm | 86.1 x 16.5 | 105.0 x 31.9 | 11.8 | 0.50 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Shaheed Tareq Huda Hall (tareqHudaHall) | osm | 62.8 x 9.5 | 103.8 x 38.8 | 30.1 | 0.27 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Shaheed Tareq Huda Hall (south block) (tareqHudaSouth) | osm | 69.4 x 10.0 | 103.8 x 38.8 | 15.6 | 0.34 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Shaheed Mohammad Shah Hall (shahHallNorth) | osm | 60.2 x 9.9 | 107.0 x 26.8 | 24.4 | 0.43 | low | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| Shaheed Mohammad Shah Hall (south block) (shahHallSouth) | osm | 71.0 x 10.5 | 107.0 x 26.8 | 20.1 | 0.52 | medium | estimated: adapted from OSM (part of a larger outline, or reshaped), differs from it |
| CUET Gymnasium (gymnasium) | osm | 30.7 x 21.4 | 30.6 x 21.5 | 0.0 | 1.00 | medium | OSM only: same as its source, not checked independently |

## Ground heights

Relative to the Main Gate. "Sampled" is the smoothed elevation model at the middle of the building; "scene" is the level ground it stands on.
The source (Copernicus GLO-90 through open-meteo.com) has 90 m cells, whole metres, about 4 m accuracy, and includes tree tops and roofs. Differences between neighbouring buildings are therefore indicative only.

| Building | Sampled (m) | Scene (m) |
|---|---|---|
| Sonali Bank PLC (sonaliBank) | 1.9 | 2.1 |
| CUET Post Office (postOffice) | 2.5 | 2.1 |
| PME Building (pmeBuilding) | 7.7 | 7.7 |
| Shah Hall Extension (west shed) (shahHallExtA) | 2.9 | 3.5 |
| Shah Hall Extension (shahHallExtB) | 4.3 | 3.5 |
| Bangabandhu Hall Extension (hallExtension) | 6.2 | 7.7 |
| ICT Division (ictDivision) | 8.4 | 8.4 |
| Incubator service building (incubatorPlant) | 8.4 | 7.7 |
| Shops opposite the gate (shops) | -1.0 | -0.9 |
| Bus stop shops (busShelter) | -0.5 | -0.9 |
| Five-storey building south of the highway (roadsideBlock) | -1.7 | -1.7 |
| Imam Gazzali University College (gazzaliNorth) | 5.1 | 5.7 |
| Imam Gazzali University College (gazzaliEast) | 6.1 | 5.7 |
| BDSET Training Center wing (westWing) | 7.1 | 7.7 |
| West gallery block (inner) (westRearInner) | 7.6 | 7.7 |
| West gallery block (outer) (westRearOuter) | 7.5 | 7.7 |
| East gallery block (inner) (eastInner) | 8.4 | 7.7 |
| East gallery block (outer) (eastOuter) | 8.4 | 7.7 |
| Link between the east blocks (eastLink) | 8.4 | 7.7 |
| Annex behind the tower (towerAnnex) | 8.1 | 7.7 |
| Incubation Building (oval tower) (incubatorTower) | 8.0 | 7.7 |
| CUET Medical Centre (medicalCentre) | 0.7 | 0.8 |
| Canteen 1 (canteen1) | 1.9 | 1.7 |
| Canteen 2 (canteen2) | 1.5 | 1.7 |
| Canteen 1 (west arm) (canteen1West) | 1.8 | 1.7 |
| Administrative Building 2 (adminBuilding2) | 4.7 | 4.7 |
| TSC Building (tscWest) | 1.6 | 1.7 |
| TSC Building (tscEast) | 1.8 | 1.7 |
| East and West Gallery (gallery) | 8.1 | 8.1 |
| Pre-Engineering Building (preEngineering) | 7.6 | 7.5 |
| Old Administration Building (Registrar) (oldAdmin) | 9.3 | 9.3 |
| Library Annex (round building) (libraryAnnex) | 9.9 | 9.9 |
| Academic Building 1 (Civil Engineering) (civil) | 11.7 | 11.6 |
| Academic Building 2 (EEE and Mechanical Engineering) (eme) | 11.7 | 11.8 |
| ME Workshop (machine shop) (workshop) | 8.9 | 9.0 |
| Central Library (new building) (centralLibrary) | 11.6 | 11.5 |
| CUET Auditorium (auditorium) | 11.7 | 11.9 |
| Academic Building 5 (Architecture and URP) (academic5) | 12.0 | 11.9 |
| Academic Building 3 (CSE and ETE) (cse) | 12.4 | 11.8 |
| Shamshen Nahar Khan Hall (shamshenNahar) | 6.1 | 5.6 |
| Taposhi Rabeya Hall (tapashiRabeya) | 6.1 | 6.1 |
| Sufia Kamal Hall (sufiaKamal) | 5.1 | 5.6 |
| Muktijoddha Hall (north block) (muktijoddhaNorth) | -0.8 | -0.5 |
| Muktijoddha Hall (south block) (muktijoddhaSouth) | -0.3 | -0.5 |
| Muktijoddha Hall (dining and common rooms) (muktijoddhaMiddle) | -0.6 | -0.5 |
| Muktijoddha Hall (link) (muktijoddhaLink) | -0.7 | -0.5 |
| Shahid Abu Sayed Hall (abuSayed) | -1.3 | -1.2 |
| Curved building under construction (unnamed on the maps) (curvedBuilding) | 4.8 | 4.8 |
| Hall under construction north of Sufia Kamal Hall (newHall) | 4.4 | 4.4 |
| Teachers' dormitory tower (dormitoryTower) | 1.2 | 1.1 |
| Water tower (waterTower) | 3.2 | 3.2 |
| CUET Central Mosque (mosque) | 0.9 | 0.9 |
| CUET Sub-station (substation) | 3.0 | 3.0 |
| Institute of Earthquake Engineering Research (earthquakeInstitute) | 12.1 | 11.9 |
| CUET Canteen 3 (canteen3) | 11.9 | 11.9 |
| CUET School & College (schoolEast) | 0.2 | 0.1 |
| CUET School & College (schoolNorth) | 0.1 | 0.0 |
| Dr. Qudrat-E-Khuda Hall (qkHallNorth) | 0.7 | 0.6 |
| Shaheed Tareq Huda Hall (tareqHudaHall) | 2.0 | 1.8 |
| Shaheed Tareq Huda Hall (south block) (tareqHudaSouth) | 1.8 | 1.8 |
| Shaheed Mohammad Shah Hall (shahHallNorth) | 1.5 | 0.8 |
| Shaheed Mohammad Shah Hall (south block) (shahHallSouth) | 0.3 | 0.8 |
| CUET Gymnasium (gymnasium) | -1.2 | -1.1 |

## Aircraft

Measured from every vertex of `Full_Aircraft.glb` with all node transforms applied.

| | Model file | In the scene |
|---|---|---|
| Wingspan (x, winglet to winglet) | 1.4480 m | 1.4100 m |
| Height (y) | 0.4060 m | 0.3953 m |
| Length (z) | 1.2389 m | 1.2063 m |

Scale: 1.41 / 1.44803 = 0.97374 on all axes. Wheel offset: 0.2350 x 0.97374 = 0.22883 m.

Building outlines contain information from OpenStreetMap, (c) OpenStreetMap contributors, ODbL. OpenStreetMap via Overpass API, 2026-12-30T06:37:21Z.
