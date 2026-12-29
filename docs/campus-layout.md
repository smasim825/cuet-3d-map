# Campus layout: Main Gate to Central Field

![2D layout](campus-map.svg)

Positions live in [`src/data/campusLayout.js`](../src/data/campusLayout.js). The 3D scene and the map above are both built from that file. After changing it, run `npm run map` to redraw the map.

## Coordinates

- Origin (0, 0): centre of the CUET Main Gate, 22.46009° N, 91.97108° E.
- Positions are `[east, north]` in metres. In the scene, +x is east and −z is north.
- `fromLatLon` and `toLatLon` in [`src/data/geo.js`](../src/data/geo.js) convert to and from latitude and longitude.

## Where things are

| Place | East (m) | North (m) | Position from | Tour folder |
|---|---:|---:|---|---|
| Main Gate (28.3 m wide, faces south) | 0 | 0 | satellite | 01–03 |
| Chittagong–Kaptai Road, opposite the gate | 0 | −25 | satellite | 02 |
| Sonali Bank | 48 | 19 | OpenStreetMap | 03 |
| Post Office | 64 | 23 | OpenStreetMap | 03 |
| Medical Centre (three storeys, glass front) | −25 | 79 | satellite | 04–05 |
| Canteens 1 and 2 | −37 and −40 | 166 and 149 | OpenStreetMap | 06 |
| Canteen yard, palms and benches | −19 | 155 | tour frames | 06 |
| Basketball court | −39 | 197 | satellite | 06–07 |
| Central lawn | −24 | 199 | satellite | 06–07 |
| Goal Chattar roundabout | −2 | 206 | satellite | 07 |
| Academic Road | 11 to 108 | 211 to 217 | OpenStreetMap | 07 |
| Administrative Building 2 | 68 | 246 | satellite | 07 |
| Incubator gatehouse | 194 | 19 | satellite | 03 |
| Octagonal pond | 192 | 53 | satellite | 03–04 |
| Oval tower (about 41 m high) | 199 | 90 | satellite | 03–04 |
| BDSET wing, six storeys | 163 | 78 | satellite | 03–04 |
| East gallery blocks | 232 and 245 | 88 and 81 | satellite | 03–04 |
| PME Building | 277 | 36 | satellite | 04 |
| Covered walkway | 102 | 221 to 244 | tour frames | 08 |
| East and West Gallery | 142 | 233 | OpenStreetMap | 08 |
| TSC (round hall and two wings) | −58 | 249 | satellite | none |
| Calligraphy mural, Old Administration Building | 165 | 220 | building: OpenStreetMap; mural: tour frames | 09 |
| Guard booth on Academic Road | 218 | 205 | tour frames | 09 |
| CUET Auditorium | 322 | 220 | OpenStreetMap | 09 |
| Academic Building 5 | 354 | 261 | OpenStreetMap | 10 |
| New academic building site | 332 | 363 | satellite | 11 |
| CSE tower | 311 | 414 | satellite | 11, 13, 15 |
| Academic Building 1 (Civil) | 274 | 264 | satellite | 09, 12 |
| Central Library (new building) | 265 | 305 | OpenStreetMap | 12 |
| Academic Building 2 (EEE and ME) | 259 | 415 | OpenStreetMap | 13 |
| ME Workshop | 186 | 401 | OpenStreetMap | 13 |
| Sufia Kamal Hall, front gate | 120 | 488 | satellite | 16–17 |
| Shamshen Nahar Khan Hall, corner booth | 161 | 507 | satellite | 16 |
| CUET Central Field (pitch) | −85 | 538 | satellite | 18 |
| Taposhi Rabeya Hall | 182 | 600 | satellite | 15 |
| Muktijoddha Hall | −58 | 382 | satellite | 18 |
| Abu Sayed Hall | −149 | 387 | satellite | 18 |
| CUET Gymnasium | −132 | 443 | OpenStreetMap | 18–19 |

## Folder names and real places

- `05_library_and_glass_building` shows the **CUET Medical Centre**, not a library. The frames follow the main road north from the gate with this building on the west side, ambulances are parked in front, and Google labels it "CUET Medical Center". The libraries are about 300 m and 370 m away, near (212, 259) and (265, 305).
- `07_central_field_and_road` shows the lawn between the basketball court and Goal Chattar. The pitch that OpenStreetMap calls "CUET Central Field" is more than 200 m further north and is not in these frames.

- `08_tsc_and_covered_walkway`: the curved brick-and-glass building is **Administrative Building 2**, which was already modelled. The Teacher-Student Centre is a different building west of Goal Chattar and is in none of the frames. Its model follows the satellite image only: the outline is measured, the facade is an interpretation.
- `13_mechanical_engineering_building`: the blue board in the frames names the Department of **Electrical and Electronic Engineering**. Google marks Mechanical Engineering at the south end of the same building, so the second board there is inferred.
- `19_sports_pavilion_building` is the **CUET Gymnasium**.
- `14_building_interior_and_elevator` was skipped; `15_rooftop_panoramic_view` was used only to check the layout.

## How it was measured

1. Outlines were traced on Google satellite view with a metre grid from the gate.
2. Tall buildings lean in satellite images. Roofs were moved back to their bases, and the size of the lean gave the heights.
3. The layout was drawn over Google and Esri images and corrected before any 3D work.
4. The finished 3D scene was viewed from directly above and laid over the Google image again.

## How far to trust it

- Neighbouring things: about 1 m on the ground, 2 m for building bases.
- Absolute position: Google and Esri disagree by about 1 m at the gate and 4 m at the incubator.
- PME Road (brick part), the bank and the post office are hidden by trees. They follow OpenStreetMap, about 5 m.
- Heights come from the lean and the number of storeys, about 2 m.
- The canteens are mostly hidden by trees. They follow OpenStreetMap, about 5 m.
- Bins, barriers, lamps, benches, palms, the painted kiosk, low text walls and the post box are placed by eye from the tour frames.
- Trees fill areas traced from the images. Single trunks are not surveyed.
- Grey buildings were seen only from above, so they are plain blocks.

- North and east campus: Google and OpenStreetMap agree to about 2 m. Esri sits about 13 m too far north on the hill, so it was not used there.
- The CUET campus-map page (https://cuet.ac.bd/about/campus-map) held no map when checked in December 2026.
- The mural, booth, walkway, signs, hall walls, gates, material heaps and street furniture were placed by eye from the frames.
- The hill is flat. Visit mode walks at a fixed eye height, so the stairs of the covered walkway are reduced to five low steps.

## Left out

The west side of the Medical Centre and the straight sides of Administrative Building 2 are not in the frames, so they are plain. The canteen painting, calligraphy mural and Sufia Kamal mosaic are simplified redraws, and most hand-written wall texts are not copied. No perimeter fence is modelled around the lawn because the frames show none.

These appear in folders 01–07, but no source shows where they are: the red-roofed kiosk and sculpture (01), the yellow building and billboard beyond the shops (02), and the small sheds past the post office (03), and the halls glimpsed between trees west of the court (07).

Contains information from OpenStreetMap, © OpenStreetMap contributors, available under the Open Database Licence.
