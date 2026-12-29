# Campus layout: Main Gate, IT Business Incubator and Goal Chattar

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

## Folder names and real places

- `05_library_and_glass_building` shows the **CUET Medical Centre**, not a library. The frames follow the main road north from the gate with this building on the west side, ambulances are parked in front, and Google labels it "CUET Medical Center". The libraries are about 300 m and 370 m away, near (212, 259) and (265, 305).
- `07_central_field_and_road` shows the lawn between the basketball court and Goal Chattar. The pitch that OpenStreetMap calls "CUET Central Field" is more than 200 m further north and is not in these frames.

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

## Left out

The west side of the Medical Centre and the straight sides of Administrative Building 2 are not in the frames, so they are plain. The canteen painting is a simplified redraw, and hand-written wall texts are not copied. No perimeter fence is modelled around the lawn because the frames show none.

These appear in folders 01–07, but no source shows where they are: the red-roofed kiosk and sculpture (01), the yellow building and billboard beyond the shops (02), and the small sheds past the post office (03), and the halls glimpsed between trees west of the court (07).

Contains information from OpenStreetMap, © OpenStreetMap contributors, available under the Open Database Licence.
