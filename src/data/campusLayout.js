/*
 * CUET campus layout: where things are. No geometry lives here.
 *
 * All positions are [east, north] in metres from the Main Gate (see geo.js),
 * at ground level. In satellite images tall buildings lean away from their
 * bases, so roofs were traced and then moved back to the base.
 *
 * `source` says what a position rests on:
 *   satellite  traced from Google satellite view; about +-1 m between things on
 *              the ground, +-2 m for building bases. Esri imagery shows the same
 *              shapes but sits about 4 m further west at the incubator (1 m at
 *              the gate), so that is the limit on absolute position. On the hill
 *              (north of 220, east of 40) Esri is stretched about 13 m north by the
 *              terrain, so only Google and OpenStreetMap were used there.
 *   osm        OpenStreetMap, used where trees hide the ground; about +-5 m
 *   frames     side and order seen in the tour frames, distance judged by eye;
 *              used only for small street furniture
 * `seen` lists the tour folders (01-19) that show the place. `context` marks
 * neighbours known only from above: they get plain massing, not invented detail.
 *
 * Contains information from OpenStreetMap, (c) OpenStreetMap contributors, ODbL.
 */

export const mainGate = {
  name: 'CUET Main Gate',
  source: 'satellite',
  seen: [1, 2, 3],
  // CuetMainGate.js is 21.7 units wide; the gate is 28.3 m wide on the ground.
  scale: 1.305,
  modelCentreX: 10.84,
  front: [0.1, -5.0], // middle of the front face
  yaw: 0, // faces due south
  // Brick boundary wall either side, left to right as seen from the highway.
  wallLeft: [[-33, -14.6], [-20, -3.7], [-13, -3.9]],
  wallRight: [[13.4, -3.4], [22.3, -3.2], [32.9, -10.3]],
  seatLeft: [[-14.7, -6.6], [-20.9, -6.2], [-31.6, -15.2]],
  lampLeft: [-23.2, -7.4],
};

export const roads = [
  {
    id: 'highway', name: 'Chittagong-Kaptai Road (R163)', surface: 'asphalt', source: 'satellite', seen: [2],
    // [east, north, width]
    path: [[-176, -47.5, 9.5], [-150, -44, 9.5], [-120, -38.8, 9.8], [-100, -35.9, 9.4], [-80, -33.4, 9], [-60, -30.8, 8.4], [-40, -28, 8.4], [-20, -25.7, 7.4], [0, -24.7, 6.6], [30, -21.4, 6], [60, -18.4, 5.8], [80, -16.3, 6.4], [105, -13.8, 6.6], [154, -10.5, 6.8], [200, -8.2, 6.8], [240, -6.8, 6.8], [290, -5.5, 6.8], [330, -5.8, 6.8]],
  },
  { id: 'mainRoadNorthbound', name: 'CUET Main Road', surface: 'asphalt', source: 'satellite', seen: [3, 4, 5, 6, 7], path: [[-4.4, -4, 7.6], [-4.6, 8, 6.4], [-4.2, 30, 6], [-3.8, 60, 5.6], [-4.2, 95, 5.6], [-5.2, 125, 6.2], [-5.6, 145, 6], [-4.4, 165, 4.6], [-6.2, 185, 5.4], [-9.5, 196, 6]] },
  { id: 'mainRoadSouthbound', name: 'CUET Main Road', surface: 'asphalt', source: 'osm', seen: [3, 4, 5, 6, 7], path: [[4.6, -4, 6.4], [4.8, 8, 6], [4.4, 30, 5.4], [4, 60, 5], [3.6, 95, 5], [3.4, 130, 5.4], [2.6, 165, 4.6], [3, 185, 5], [5.5, 196, 6]] },
  { id: 'mainFootpath', name: 'Footpath beside CUET Main Road', surface: 'brick', source: 'satellite', seen: [4, 5, 6, 7], path: [[-9.2, 10, 1.8], [-8.6, 30, 1.8], [-8, 60, 1.8], [-8.4, 95, 1.8], [-9.6, 125, 1.8], [-9.6, 150, 1.8], [-9.4, 165, 1.8], [-10.4, 178, 1.8], [-12.7, 188, 1.8], [-15.2, 195, 1.8], [-17.4, 201, 1.8], [-18.9, 208, 1.8], [-21, 214, 1.8], [-25, 216.8, 1.8], [-41, 215.4, 1.8]] },
  { id: 'eastFootpath', name: 'East footpath beside CUET Main Road', surface: 'brick', source: 'osm', seen: [7], path: [[8.5, 22, 1.8], [8.3, 30, 1.8], [7.7, 60, 1.8], [7.3, 95, 1.8], [7.4, 130, 1.8], [6.2, 165, 1.8], [7, 185, 1.8], [9.4, 192, 1.8], [10.4, 200, 1.8], [14.6, 206, 1.8]] },
  { id: 'pmeRoadBrick', name: 'PME Road', surface: 'brick', source: 'osm', seen: [3], path: [[5, 12.4, 4.4], [8, 13.6, 4.2], [27.3, 24.1, 4], [52.9, 35.9, 4], [72.6, 42.9, 4], [108.1, 45.9, 4], [140, 51, 4], [156, 52, 4.6]] },
  { id: 'pmeRoadConcrete', name: 'PME Road', surface: 'concrete', source: 'satellite', seen: [3, 4], path: [[155.8, 56, 4.8], [156.7, 45, 4.8], [158.2, 30, 4.4], [160.2, 17, 4.8], [161.8, 11, 5.6], [167, 8.2, 5.6], [185, 8.6, 6], [205, 9.6, 6], [226, 12, 5.6], [232.4, 16, 5], [234.6, 22, 4.4], [235.6, 29.5, 4], [248.7, 32.5, 4], [262, 34.5, 4]] },
  { id: 'medicalRoad', name: 'Medical Road', surface: 'asphalt', source: 'osm', seen: [4], path: [[-35.3, 63.6, 4], [-9.4, 63.9, 4], [-6, 63.9, 4]] },
  // North of the roundabout, and the two roads that leave it sideways.
  { id: 'mainRoadNorthA', name: 'CUET Main Road', surface: 'asphalt', source: 'osm', seen: [7], path: [[-6.2, 221, 5.6], [-6.6, 240, 5.6], [-7.2, 283, 5.6]] },
  { id: 'mainRoadNorthB', name: 'CUET Main Road', surface: 'asphalt', source: 'satellite', seen: [7], path: [[3.5, 221, 5.8], [3.6, 240, 5.6], [3.1, 283, 5.6]] },
  { id: 'academicRoad', name: 'Academic Road', surface: 'asphalt', source: 'osm', seen: [7], path: [[11, 210.6, 5.6], [26, 211.2, 5], [56.4, 213.2, 5], [82.4, 215, 5], [107.8, 216.6, 5]] },
  { id: 'southNorthRoad', name: 'South-North Road', surface: 'asphalt', source: 'osm', seen: [7], path: [[-95, 213, 4.6], [-70, 216, 4.6], [-45, 219, 4.6], [-23, 220.4, 4.6]] },
  { id: 'adminDrive', name: 'Drive to Administrative Building 2', surface: 'concrete', source: 'osm', seen: [7], path: [[56.4, 213.2, 6.4], [54.8, 222, 5], [54.6, 228.4, 4.6], [55.6, 232, 4.4], [60, 235, 4.2], [75, 236, 4.2], [78.6, 234, 4.2], [80, 228, 4.4], [82, 216, 5]] },
  // ---- north and east campus (folders 08-19)
  { id: 'mainRoadNorthA2', name: 'CUET Main Road', surface: 'asphalt', source: 'satellite', seen: [17, 18], path: [[-7.2, 283, 5.6], [-8, 330, 5], [-9.4, 380, 4.6], [-9.8, 415, 4.8], [-10, 440, 4.8], [-9.6, 500, 4.6], [-9, 560, 4.6], [-9.4, 652, 4.6], [-9.8, 700, 4.6]] },
  { id: 'mainRoadNorthB2', name: 'CUET Main Road', surface: 'asphalt', source: 'satellite', seen: [17, 18], path: [[3.1, 283, 5.6], [0.6, 330, 5], [-1.8, 380, 4.6], [-2, 415, 4.8], [-2, 440, 4.8], [-2.4, 500, 4.6], [-1.6, 560, 4.6], [-2, 652, 4.6], [-2.4, 700, 4.6]] },
  { id: 'academicRoadEast', name: 'Academic Road', surface: 'asphalt', source: 'osm', seen: [8, 9], path: [[107.8, 216.6, 5], [124, 216.8, 5], [140.3, 216.2, 5], [149.8, 212.8, 5], [166, 207.1, 5], [182, 205.4, 5], [198.1, 205.8, 5], [212, 212.6, 5], [225.8, 221.3, 5.4], [236.2, 230.1, 6]] },
  { id: 'academicRoadNorth', name: 'Academic Road', surface: 'asphalt', source: 'osm', seen: [9, 12, 13], path: [[236.2, 230.1, 6], [234.8, 260, 5], [233.4, 290, 5], [232, 322.5, 5], [229.4, 354, 4.6], [226, 382.6, 4.6], [223.1, 420, 4.6], [220.6, 450.7, 4.8], [214, 477.7, 4.8], [205.6, 498, 5.4], [198.7, 514.2, 7]] },
  { id: 'academicFootpath', name: 'Footpath beside Academic Road', surface: 'brick', source: 'osm', seen: [9], path: [[118, 211.6, 1.8], [139.2, 211, 1.8], [148, 207.7, 1.8], [164.8, 201.9, 1.8], [182, 200.2, 1.8], [199.4, 200.6, 1.8], [214.6, 208, 1.8], [229.2, 217.2, 1.8], [238, 224.4, 1.8]] },
  { id: 'auditoriumRoad', name: 'Auditorium Road', surface: 'asphalt', source: 'osm', seen: [9, 10], path: [[236.2, 230.1, 5], [262, 231.8, 4.2], [292, 234.2, 4.2], [300, 236.4, 4.2], [308.6, 240.4, 4.2], [313.8, 243.4, 4.2], [317.4, 247.6, 4.2], [317, 254, 4.2], [316, 270, 4.2], [314.7, 285, 4.2]] },
  { id: 'canteen3Road', name: 'Canteen 3 Road', surface: 'concrete', source: 'osm', seen: [11, 12], path: [[233.4, 289.6, 4], [262, 290.6, 3.8], [290.7, 292, 3.8], [303.2, 292, 4], [314.7, 285, 4]] },
  { id: 'siteTrack', name: 'Track past the building site', surface: 'earth', source: 'osm', seen: [11], path: [[303.2, 292.3, 4.4], [303.5, 306.5, 4.4], [304.6, 323, 4.4], [302.4, 340, 4.4], [300.6, 355.8, 4], [298.8, 371.4, 4], [294.4, 386, 4]] },
  { id: 'emeRoadNorth', name: 'New Academic Building Road', surface: 'concrete', source: 'osm', seen: [13], path: [[220.6, 450.7, 4], [250, 452.2, 4], [276, 453.2, 4], [284, 452, 4], [289, 447.4, 4], [291, 440, 4]] },
  // Between EME and CSE. OpenStreetMap leaves 5 m here; the satellite shows a wider lane.
  { id: 'emeRoadEast', name: 'New Academic Building Road', surface: 'concrete', source: 'satellite', seen: [13, 15], path: [[291, 440, 4.4], [293, 414, 4.4], [294.6, 389.6, 4.4], [294.4, 386, 4.2]] },
  { id: 'sufiaKamalHallRoad', name: 'Sufia Kamal Hall Road', surface: 'asphalt', source: 'osm', seen: [16, 17], path: [[-2, 422.4, 6], [12, 429.3, 4.6], [50, 448.2, 4.4], [95.1, 470.5, 4.4], [134.6, 488.6, 4.4], [155.2, 497.5, 4.4], [166.2, 501, 4.4], [198.7, 514.2, 6], [213.9, 521.5, 4.6], [250, 534, 4]] },
  { id: 'hallLane', name: 'Lane between the halls', surface: 'earth', source: 'satellite', seen: [16], path: [[157, 498.6, 4.6], [155.5, 505, 4], [149.5, 527, 4], [141.7, 556, 4], [141, 566, 4], [160, 572, 4], [199, 582, 4]] },
  { id: 'hallLaneEast', name: 'Track east of the halls', surface: 'asphalt', source: 'osm', path: [[213.9, 521.5, 4], [213.6, 532, 4], [216.4, 554.5, 4], [219.2, 578.4, 4], [225.4, 648.7, 4]] },
  { id: 'fieldRoadSouth', name: 'Central Field Road', surface: 'asphalt', source: 'osm', seen: [18, 19], path: [[-9.8, 423.4, 5], [-24, 422.4, 4], [-60, 420.8, 4], [-106.9, 419.2, 4], [-147, 418.7, 4], [-185, 416.4, 3.6]] },
  { id: 'fieldRoadWest', name: 'Central Field Road', surface: 'earth', source: 'satellite', path: [[-147.8, 418.7, 3.2], [-148.8, 463, 3.2], [-150, 520, 3.2], [-151, 600, 3.2], [-151.6, 649, 3.6]] },
  { id: 'fieldRoadNorth', name: 'Central Field Road', surface: 'asphalt', source: 'osm', path: [[-9.4, 652.5, 4], [-80, 651, 4], [-151.6, 649, 4]] },
  { id: 'mosqueRoad', name: 'Masjid Road', surface: 'concrete', source: 'osm', path: [[-7, 280.4, 3.6], [-54, 278.6, 3.6], [-101, 276.6, 3.6]] },
  { id: 'mosqueRoadWest', name: 'Moshzid Road', surface: 'concrete', source: 'osm', path: [[-94.6, 213.3, 3.4], [-98.6, 245, 3.4], [-101, 276.6, 3.4], [-103.4, 284, 3], [-110, 292, 3], [-115.5, 306, 3], [-116, 322, 3], [-108, 338, 3], [-101.4, 352, 3], [-102, 370, 3], [-105, 395, 3.4], [-106.9, 419, 4]] },
  { id: 'hallRoad', name: 'Bangabandhu and Shah Hall Road', surface: 'asphalt', source: 'osm', context: true, path: [[-90.5, 99.6, 4], [-9.4, 112.2, 4], [-6, 112.7, 4]] },
];

export const paving = [
  { id: 'gateApron', surface: 'asphalt', source: 'satellite', outline: [[-8.6, -3.5], [8, -3.5], [8.3, -13], [11.5, -19.5], [11.5, -22], [-14, -23.5], [-10.5, -17], [-8.8, -13]] },
  { id: 'gatePaversWest', surface: 'pavers', source: 'satellite', outline: [[-8.8, -5], [-8.8, -14], [-24, -15], [-28, -16.6], [-33, -15], [-20, -4], [-14, -4]] },
  { id: 'gatePaversEast', surface: 'pavers', source: 'satellite', outline: [[8.2, -5], [14, -3.5], [22.3, -3.3], [32.8, -10.3], [27, -12.8], [8.4, -12.8]] },
  { id: 'gateInner', surface: 'asphalt', source: 'satellite', outline: [[-8, -3.6], [8, -3.6], [7.8, 9], [6, 14], [-1, 9.4], [-1.6, 9.4], [-8, 9]] },
  { id: 'crossPath', surface: 'concrete', source: 'satellite', outline: [[157.5, 48.8], [222.4, 50], [221.6, 54.4], [213, 54], [210, 57], [209.8, 64], [185.5, 62.5], [184.8, 70], [182, 70], [182.6, 55.5], [180, 53], [160, 52], [157.5, 53.5]] },
  { id: 'driveWest', surface: 'concrete', source: 'satellite', outline: [[187.6, 20], [191.2, 20], [191.2, 49], [186, 49], [187.6, 44]] },
  { id: 'driveEast', surface: 'concrete', source: 'satellite', outline: [[194.8, 20], [198.6, 20], [198.6, 45], [201, 49], [194.8, 49]] },
  { id: 'gatehouseApron', surface: 'concrete', source: 'satellite', outline: [[185.8, 11], [203, 12], [201.5, 21], [187, 20]] },
  { id: 'bankForecourt', surface: 'brick', source: 'osm', outline: [[38, 20.5], [49, 23.6], [47, 32], [36, 27]] },
  { id: 'medicalForecourt', surface: 'concrete', source: 'frames', seen: [5], outline: [[-18.2, 65.4], [-11.4, 65.4], [-11.2, 88.6], [-17.8, 88.6]] },
  // Tarmac around the roundabout island.
  { id: 'goalChattar', surface: 'asphalt', source: 'satellite', seen: [7], outline: [[-10.6, 187], [-12.4, 192], [-14.6, 197], [-16.5, 203], [-17.5, 210], [-19.6, 215], [-24, 218.4], [-24, 222.6], [-16, 221.8], [-10.6, 222.4], [-9, 226], [-3.5, 226], [-2.8, 222], [0.2, 222], [0.7, 226], [6.4, 226], [7, 219.5], [9, 216], [12, 213.6], [12, 207.8], [9.6, 206.6], [8.4, 200], [7.6, 193], [5.7, 187], [0.5, 187], [0, 193], [-1.8, 197], [-4.2, 193], [-4.6, 187]] },
  { id: 'canteenYard', surface: 'earth', source: 'satellite', seen: [6], outline: [[-29, 153.5], [-27, 145], [-10.6, 143], [-10.6, 176], [-14, 184.6], [-24, 183.4], [-33, 187], [-47, 186], [-46.5, 178.5], [-32, 178.4]] },
  { id: 'yardBrick', surface: 'brick', source: 'frames', seen: [6], outline: [[-26, 151.5], [-17.4, 151.5], [-17, 163.4], [-25.4, 164]] },
  { id: 'fieldLawn', surface: 'lawn', source: 'satellite', seen: [6, 7], outline: [[-30.6, 187.4], [-24, 184.4], [-14.2, 186.2], [-16.6, 193.6], [-18.8, 200.6], [-20.4, 208], [-22.6, 214], [-30, 214.6], [-30.4, 208]] },
  { id: 'hotashaChottor', surface: 'asphalt', source: 'satellite', seen: [17], outline: [[-12.4, 412], [0.4, 412], [1.6, 418.6], [6, 422], [6, 428.4], [1.2, 431], [0.4, 438], [-12.6, 438], [-13.6, 427], [-17, 425], [-17, 420.8], [-13.4, 419.4]] },
  { id: 'hallJunction', surface: 'asphalt', source: 'satellite', seen: [16], outline: [[186, 507], [195, 508], [201, 500], [207, 502], [205, 512], [216, 519], [214, 524], [204, 520], [184, 511]] },
  { id: 'playground', surface: 'lawn', source: 'osm', seen: [18, 19], outline: [[-143.6, 645], [-29.4, 646], [-26, 430.4], [-111.6, 430], [-117.4, 463.4], [-143.6, 462.6]] },
  { id: 'cricketNorth', surface: 'earth', source: 'satellite', lift: 0.04, outline: [[-78, 574.6], [-74.4, 574.6], [-73.8, 598.4], [-77.2, 598.4]] },
  { id: 'cricketSouth', surface: 'earth', source: 'satellite', lift: 0.04, outline: [[-78.6, 465.6], [-75.6, 465.6], [-75.4, 485.8], [-78.2, 485.8]] },
  { id: 'fieldCourt', surface: 'court', source: 'satellite', outline: [[-142.2, 636.4], [-128.2, 636.4], [-128.2, 643.4], [-142.2, 643.4]] },
  { id: 'siteGround', surface: 'earth', source: 'satellite', seen: [11], outline: [[280, 339], [296, 324], [312, 326], [318, 342], [362, 344], [362, 376], [322, 378], [318, 386], [302, 386], [300, 372], [284, 366]] },
  { id: 'curvedSiteGround', surface: 'earth', source: 'satellite', context: true, outline: [[4, 358], [30, 356], [44, 338], [62, 322], [80, 320], [96, 330], [120, 326], [140, 316], [158, 318], [156, 380], [136, 410], [120, 404], [112, 376], [44, 376], [28, 370], [4, 366]] },
  { id: 'courtyardPath', surface: 'brick', source: 'frames', seen: [10], outline: [[317, 258.6], [349.6, 259], [349.4, 263], [317, 262.4]] },
  { id: 'courtyardGarden', surface: 'earth', source: 'frames', seen: [10], outline: [[320.4, 263], [348.4, 263.4], [348.2, 271.4], [334.6, 271], [320.2, 268.6]] },
  { id: 'emeForecourt', surface: 'concrete', source: 'frames', seen: [12, 13], outline: [[223, 428], [228.6, 428.4], [227.9, 437], [222.4, 436.6]] },
  { id: 'libraryForecourt', surface: 'brick', source: 'frames', seen: [11, 12], outline: [[245.6, 291.8], [256, 292.2], [255.6, 295.4], [246.4, 295]] },
  { id: 'gymApron', surface: 'concrete', source: 'satellite', outline: [[-139.6, 421], [-126, 421], [-124.6, 429], [-139.8, 426.8]] },
  { id: 'galleryPath', surface: 'concrete', source: 'frames', seen: [8], outline: [[140.6, 218.4], [143.4, 218.2], [144, 226.4], [141.2, 226.2]] },
  { id: 'court', surface: 'court', source: 'satellite', seen: [6, 7], outline: [[-47.6, 185.4], [-31, 185.6], [-30, 208], [-48.6, 208.8]] },
];

export const incubator = {
  name: 'Sheikh Kamal IT Business Incubator, CUET',
  tower: {
    name: 'Incubation Building (oval tower)', source: 'satellite', seen: [3, 4],
    centre: [199, 90.2], podiumRadius: 12.6, radius: 13.2, height: 41,
  },
  portico: { source: 'satellite', seen: [3, 4], centre: [201.3, 73.4], width: 10.4, depth: 9.2, yaw: 3.5 },
  plaza: { source: 'satellite', seen: [4], centre: [200, 89], radius: 21, level: 1.2 },
  steps: { source: 'satellite', seen: [4], centre: [202.4, 66.2], width: 15.4, depth: 4.4, yaw: 3.5 },
  // Outline of the ground between plaza and steps, at plaza level.
  landing: [[194.9, 72], [194.9, 68], [210, 68.9], [211, 73]],
  pond: { name: 'Octagonal pond', source: 'satellite', seen: [3, 4], centre: [192.1, 53.1], width: 6.2 },
  gatehouse: { name: 'Incubator gatehouse', source: 'satellite', seen: [3], centre: [194, 19], width: 16.6, yaw: 4.5 },
  // Red-brick base, pink posts, white pickets.
  fence: {
    source: 'satellite', seen: [3],
    west: [[160.2, 48.4], [160.6, 34], [163.4, 20], [166, 14.8], [169.6, 12.4], [185.9, 15.2]],
    east: [[202, 17], [218, 15.7], [225, 17.6], [227.6, 21], [222.6, 49.6]],
    northEast: [[221.8, 54.8], [226.5, 61]],
    northWest: [[157.4, 54], [156.8, 63.5]],
  },
  planters: [
    { id: 'steps', source: 'satellite', seen: [4], height: 0.95, shrubs: true, outline: [[186.4, 62.9], [193.4, 62.9], [194.6, 65.4], [194.6, 70.4], [189.5, 72.2], [185, 72], [184.9, 66]] },
    { id: 'wing', source: 'satellite', seen: [4], height: 0.7, outline: [[161, 52.8], [179.8, 53.6], [182, 56], [181.3, 69.4], [180.6, 71.6], [163, 58]] },
    { id: 'east', source: 'satellite', seen: [4], height: 0.7, outline: [[212.6, 54.8], [218.6, 55], [218.6, 67], [211, 67.6], [210.8, 57.4]] },
  ],
  gardens: [
    { id: 'west', source: 'satellite', outline: [[163.6, 48], [180, 48.4], [185.6, 46], [187, 43], [187, 24], [184.6, 20.5], [170, 17], [165.4, 22], [162.8, 36]] },
    { id: 'east', source: 'satellite', outline: [[199.4, 44], [202, 48.8], [219.6, 49], [224, 24], [222.6, 19], [204, 19.6], [199.4, 22]] },
    { id: 'median', source: 'satellite', outline: [[191.4, 27.5], [194.6, 27.5], [194.6, 46.4], [191.4, 46.4]] },
  ],
  // `sides` run counter-clockwise seen from above.
  wings: [
    {
      id: 'westWing', name: 'BDSET Training Center wing', levels: 6, height: 22.5, source: 'satellite', seen: [3, 4], style: 'grid',
      sides: [
        { face: 'grid', pts: [[161.8, 58.8], [179.3, 72.6]] },
        { face: 'windows', curved: true, pts: [[179.3, 72.6], [175.8, 78.3], [173.8, 83.3], [173.1, 90]] },
        { face: 'plain', pts: [[173.1, 90], [150.8, 90.5]] },
        { face: 'windows', curved: true, pts: [[150.8, 90.5], [150.9, 83.3], [152.7, 76.3], [156.8, 66.3], [161.8, 58.8]] },
      ],
    },
    {
      id: 'westRearInner', name: 'West gallery block (inner)', levels: 4, height: 14.5, source: 'satellite', seen: [3, 4], style: 'gallery',
      sides: [
        { face: 'gallery', curved: true, pts: [[173.4, 90.2], [174.4, 94], [176.4, 99.5], [178.6, 104.5], [179.6, 110.5], [179.7, 116.8]] },
        { face: 'panel', pts: [[179.7, 116.8], [172.2, 110.1]] },
        { face: 'plain', curved: true, pts: [[172.2, 110.1], [170.6, 107], [167, 99.5], [166, 90.4]] },
        { face: 'plain', pts: [[166, 90.4], [173.4, 90.2]] },
      ],
    },
    {
      id: 'westRearOuter', name: 'West gallery block (outer)', levels: 4, height: 14.5, source: 'satellite', context: true, style: 'gallery',
      sides: [
        { face: 'plain', curved: true, pts: [[160.6, 90.6], [161.2, 99.5], [165, 108.3], [170.8, 113.6]] },
        { face: 'plain', pts: [[170.8, 113.6], [174.4, 114.4], [173, 120.2], [168.5, 125.7]] },
        { face: 'plain', curved: true, pts: [[168.5, 125.7], [161.5, 118.5], [156.5, 111], [152.3, 99.5], [151, 90.6]] },
        { face: 'plain', pts: [[151, 90.6], [160.6, 90.6]] },
      ],
    },
    {
      id: 'eastInner', name: 'East gallery block (inner)', levels: 4, height: 14.5, source: 'satellite', seen: [3, 4], style: 'gallery',
      sides: [
        { face: 'panel', pts: [[225.1, 75.3], [231, 71.2]] },
        { face: 'plain', curved: true, pts: [[231, 71.2], [234.3, 77], [235.4, 83], [235.7, 88], [237.2, 96.5], [236, 103.1]] },
        { face: 'plain', pts: [[236, 103.1], [229.1, 101.4], [227.8, 99.8]] },
        { face: 'gallery', curved: true, pts: [[227.8, 99.8], [228.5, 95.5], [228.5, 89.5], [227.1, 82.5], [225.1, 75.3]] },
      ],
    },
    {
      id: 'eastOuter', name: 'East gallery block (outer)', levels: 4, height: 14.5, source: 'satellite', seen: [4], style: 'gallery',
      sides: [
        { face: 'panel', pts: [[237, 67.9], [243.5, 63.8]] },
        { face: 'windows', curved: true, pts: [[243.5, 63.8], [247.3, 72.5], [249.9, 80], [251.4, 87.5], [251.5, 95]] },
        { face: 'plain', pts: [[251.5, 95], [244.8, 94.8], [242.8, 93.5]] },
        { face: 'gallery', curved: true, pts: [[242.8, 93.5], [243.4, 88], [242.3, 82], [240.3, 77], [237, 67.9]] },
      ],
    },
    { id: 'eastLink', name: 'Link between the east blocks', levels: 4, height: 14.5, source: 'satellite', context: true, style: 'plain', outline: [[235.5, 86.5], [243.4, 86.2], [243.2, 91], [236.2, 91]] },
    { id: 'towerAnnex', name: 'Annex behind the tower', levels: 2, height: 8, source: 'satellite', context: true, style: 'plain', outline: [[190, 98], [210, 98], [204.6, 109.5], [198.6, 123.6], [188.8, 123.6], [188.2, 121], [183, 119], [181.4, 113]] },
  ],
};

export const buildings = [
  { id: 'sonaliBank', name: 'Sonali Bank PLC', kind: 'bank', levels: 1, height: 3.4, source: 'osm', seen: [3], outline: [[38.9, 12.9], [58.8, 18.2], [57.3, 24.7], [37.4, 19.4]] },
  { id: 'postOffice', name: 'CUET Post Office', kind: 'postOffice', levels: 1, height: 3.2, source: 'osm', seen: [3], outline: [[59.8, 18.4], [69.5, 20.9], [67.7, 27.7], [58.1, 25]] },
  { id: 'pmeBuilding', name: 'PME Building', kind: 'pme', levels: 5, height: 19.5, source: 'satellite', seen: [4], outline: [[236.3, 36], [265, 41], [266.5, 27.6], [253.8, 24.6], [257, 12.4], [326, 27.5], [324.2, 36.8], [286.4, 30.6], [285, 44], [298, 46.5], [295.5, 57], [234, 46]] },

  { id: 'shahHallExtA', name: 'Shah Hall Extension (west shed)', kind: 'context', levels: 1, height: 5, source: 'satellite', context: true, outline: [[29.6, 83.6], [46.6, 83.6], [46.4, 104], [29.6, 104.4]] },
  { id: 'shahHallExtB', name: 'Shah Hall Extension', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[48.6, 88], [97.6, 86.4], [95, 98.6], [48.4, 101]] },
  { id: 'hallExtension', name: 'Bangabandhu Hall Extension', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[131.8, 58.4], [152, 58.4], [150, 67], [131.6, 62.4]] },
  { id: 'ictDivision', name: 'ICT Division', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[261.8, 71], [269.6, 71], [270.2, 88], [262.2, 88]] },
  { id: 'incubatorPlant', name: 'Incubator service building', kind: 'context', levels: 1, height: 4, source: 'satellite', context: true, outline: [[212.6, 104.2], [215.2, 108.2], [209.4, 112.2], [206.6, 108.2]] },
  { id: 'shops', name: 'Shops opposite the gate', kind: 'shops', levels: 1, height: 3.4, source: 'satellite', seen: [2], outline: [[-29.6, -42], [-7, -41], [-6.6, -33.6], [-29.6, -34.6]] },
  { id: 'busShelter', name: 'Bus stop shops', kind: 'shops', levels: 1, height: 3.2, source: 'osm', seen: [2], outline: [[-4.8, -38], [9.1, -37], [7.6, -31.5], [-5.7, -32]] },
  { id: 'roadsideBlock', name: 'Five-storey building south of the highway', kind: 'context', levels: 5, height: 17, source: 'satellite', context: true, outline: [[-45, -69.6], [-24.4, -69], [-24.6, -58.4], [-45, -59.4]] },
  { id: 'gazzaliNorth', name: 'Imam Gazzali University College', kind: 'context', levels: 2, height: 8, roof: 'redTile', source: 'satellite', context: true, outline: [[174.4, -32], [205, -30.6], [204.4, -18.6], [173.6, -19.6]] },
  { id: 'gazzaliEast', name: 'Imam Gazzali University College', kind: 'context', levels: 1, height: 4, source: 'osm', context: true, outline: [[210, -28.8], [283.8, -25.4], [284.4, -16.7], [209.6, -20]] },
];

/** The brick building with the glass front in folder 05. */
export const medicalCentre = {
  id: 'medicalCentre', name: 'CUET Medical Centre', levels: 3, height: 11.6, source: 'satellite', seen: [4, 5],
  outline: [[-33, 69.5], [-17.8, 69.5], [-17.8, 88.9], [-33, 88.9]], // south-west corner first, anticlockwise
  porch: { source: 'frames', outline: [[-29.5, 65.8], [-20, 65.8], [-20, 69.5], [-29.5, 69.5]], height: 3.7 },
  terrace: { source: 'frames', outline: [[-33, 88.9], [-13, 88.9], [-13, 92], [-33, 92]], height: 0.55 },
  ditch: { source: 'frames', outline: [[-33, 92.6], [-12.4, 92.6], [-12.4, 95], [-33, 95.6]] },
  ambulances: { source: 'frames', at: [[-13, 72.5, 90]] }, // [east, north, heading]
  planter: { source: 'frames', at: [-14.6, 86.4] },
};

/** Canteen huts and the shaded yard in front of them (folder 06). */
export const hangout = {
  // OpenStreetMap calls these Canteen 1 and 2, both "abandoned". Tree crowns
  // hide all but the roof edges, which agree with it on the satellite image.
  huts: [
    { id: 'canteen1', name: 'Canteen 1', source: 'osm', seen: [6, 7], height: 3.3, front: 'orange', roof: 'moss', outline: [[-42, 155.2], [-29.3, 155.2], [-32, 178], [-45, 176]], frontSide: 1, whiteEnd: 2 },
    { id: 'canteen2', name: 'Canteen 2', source: 'osm', seen: [6], height: 3.3, front: 'red', roof: 'blueTin', outline: [[-52, 141], [-27, 145], [-29.2, 154.6], [-40, 152.2], [-53, 150]], frontSide: 1 },
    { id: 'canteen1West', name: 'Canteen 1 (west arm)', source: 'osm', context: true, height: 3, roof: 'blueTin', outline: [[-69, 167], [-44.4, 170.4], [-45, 175.6], [-70, 172]] },
  ],
  // Everything below is seen in the frames; distances are judged by eye.
  source: 'frames', seen: [6],
  kiosk: { at: [-23.6, 160], yaw: 84 },
  palms: [
    { at: [-16.8, 153.4], size: 1.25, height: 1.7 },
    { at: [-19.6, 147.4], size: 1.0, height: 1.3 },
    { at: [-12.7, 150.4], size: 1.05, height: 1.5, inBed: true },
  ],
  beds: [[[-13.6, 148.6], [-11.8, 148.6], [-11.8, 158.6], [-13.6, 158.6]], [[-28, 157.4], [-26, 157.4], [-26, 159.6], [-28, 159.6]]],
  benches: [[[-16.2, 153.6], [-13.7, 155]], [[-20.2, 147.2], [-25, 146.8]]], // end to end
  cabinet: { at: [-15, 150.4], yaw: 12 },
  bins: { blue: [[-11.2, 161.4]], yellow: [[-25.8, 148.6]], basket: [[-22.4, 157.8], [-22, 162.4]] },
  table: { at: [-23.6, 163], yaw: 80 },
};

/** Lawn, court, roundabout and the street furniture around them (folder 07). */
export const field = {
  hoops: { source: 'frames', seen: [6, 7], at: [[-39.4, 186.2, 90], [-39.3, 208, -90]] }, // [east, north, facing]
  floodlights: { source: 'frames', seen: [6, 7], at: [[-31, 185.6], [-30, 208.2], [-48.2, 185.4], [-48.8, 209]] },
  netPosts: { source: 'satellite', seen: [7], at: [[-29.1, 195.5], [-18.9, 196]] },
  textWalls: { source: 'frames', seen: [7], paths: [[[-55, 206], [-54.4, 192]], [[-28.6, 225.2], [-19.6, 222.9]]] },
  tscSteps: { source: 'satellite', seen: [7], outline: [[-40, 224.4], [-29.4, 224.4], [-29.4, 227.6], [-40, 227.6]] },
  roundabout: {
    name: 'Goal Chattar', source: 'satellite', seen: [7], centre: [-2, 206], radius: 6.9,
    sculpture: { name: 'Sculpture of Independence', yaw: 0 }, // the figures face south
  },
  lamps: { source: 'frames', seen: [5, 6, 7], at: [[-10.3, 67.4], [-10.3, 85], [-10.8, 94.6], [-11.4, 112], [-11.6, 141], [-12.4, 171], [-16.6, 187.4], [-20.6, 201], [-23.6, 212.6]] },
  bins: { source: 'frames', seen: [7], blue: [[-24.4, 214.6]] },
  medianPoles: { source: 'frames', seen: [5, 7], at: [[-0.9, 78], [-0.9, 108], [-1, 138], [-0.9, 166], [-1.4, 190]] },
  medianShrubs: { source: 'frames', seen: [5, 7], path: [[-0.4, 68], [-0.4, 125], [-0.9, 150], [-0.9, 187]], spacing: 4.2 },
};

/** Curved building at the end of folder 07, with its garden wall and hedge. */
export const adminBuilding = {
  id: 'adminBuilding2', name: 'Administrative Building 2', levels: 3, height: 11.4, source: 'satellite', seen: [7],
  sides: [
    { face: 'plain', pts: [[41, 256], [47.5, 256]] },
    { face: 'plain', pts: [[47.5, 256], [47.5, 249.8]] },
    { face: 'plain', pts: [[47.5, 249.8], [55.4, 249.8]] },
    { face: 'drum', curved: true, pts: [[55.4, 249.8], [57.2, 245], [61.6, 241], [68.6, 239.4], [75.4, 241], [79.8, 245], [81.6, 250.6]] },
    { face: 'plain', pts: [[81.6, 250.6], [87, 251]] },
    { face: 'plain', pts: [[87, 251], [86, 272.6]] },
    { face: 'plain', pts: [[86, 272.6], [40, 270.6]] },
    { face: 'plain', pts: [[40, 270.6], [41, 256]] },
  ],
  gardenWall: { source: 'frames', path: [[26, 214.6], [38, 215.4], [47, 216.4], [51, 219], [51.8, 224], [51.7, 230], [53, 234]] },
};

// ------------------------------------------------------------------ TSC

/*
 * Teacher-Student Centre. No tour frame shows it: folder 08 is named after the
 * TSC, but its curved brick building is Administrative Building 2 (above).
 * Shape, dome and roof beams are read from the satellite image.
 */
export const tsc = {
  id: 'tsc', name: 'TSC Building', source: 'satellite', levels: 4, height: 13,
  west: [[-92.6, 246], [-72, 246.4], [-73, 264.4], [-92.8, 263]],
  east: [[-46, 247.6], [-21.4, 248.2], [-22, 270.7], [-46, 270.2]],
  drum: { centre: [-58, 248.8], radius: 13, dome: 3.6 },
  pergola: [[-57, 259], [-46, 259.4], [-46, 270.2], [-57.4, 269.8]],
  steps: { centre: [-56, 233], width: 7, yaw: 2 },
};

// ----------------------------------------- Academic Road (folders 08 and 09)

/*
 * Covered walkway up to the academic hill. Trees hide it from above. The frames
 * fix it between the east exit of the admin drive (82 east) and the lecture
 * galleries (126 east), starting at the road; within that, distances are by eye.
 */
export const coveredWalkway = {
  id: 'coveredWalkway', name: 'Covered walkway', source: 'frames', seen: [8],
  path: [[102, 220.6], [103, 244]], width: 4.2,
  branch: [[103, 241.4], [124.4, 233.6]], branchWidth: 3.2,
  shelter: { outline: [[93.6, 220.4], [100, 220.6], [100.2, 226], [93.8, 225.8]] },
  palm: [99.6, 219.7],
  roadWallWest: [[84.6, 218.6], [93.4, 219.4]],
  roadWallEast: [[104.4, 220], [122, 220.2], [139.6, 219.6]],
};

export const academicRoad = {
  source: 'frames', seen: [9],
  // Calligraphy mural on the west end wall of the old administration building.
  mural: { building: 'oldAdmin', bearing: [-1, 0], from: 5, to: 14.4, height: 3.3 },
  bankWall: [[150, 216.6], [165.4, 210.6], [182, 208.6], [197.6, 209], [206, 213]],
  booth: { name: 'Guard booth', at: [217.6, 205.4], yaw: 28, width: 3.2 },
  bins: { green: [[224.6, 210.8]], red: [[237.6, 291.6]] },
  benches: [[150, 203.4, -20], [168, 198.4, -12], [186, 197, 2], [203, 199.4, 26]], // [east, north, yaw]
  lamps: [[158, 201.2], [176, 197.6], [194, 197], [211, 203.4], [222, 210]],
  redWall: [[240.1, 239], [239.4, 246], [237.7, 268]], // in front of the Civil Building
};

/*
 * Academic buildings. `court` is an open yard inside the outline. Outlines run
 * at the base; roofs in the satellite image sit about 0.55 m north and 0.12 m
 * west of the base for every metre of height.
 */
export const academicBuildings = [
  { id: 'gallery', name: 'East and West Gallery', style: 'gallery', levels: 1, height: 5, source: 'osm', seen: [8], outline: [[126.6, 227], [158.8, 229.9], [158, 238.9], [125.7, 236.1]] },
  { id: 'preEngineering', name: 'Pre-Engineering Building', style: 'fins', levels: 3, height: 11, source: 'osm', seen: [8], outline: [[99.5, 272.7], [109.3, 262.7], [119.8, 256.1], [130.1, 252], [141.2, 249.3], [152.4, 248.5], [163.6, 248.5], [175.3, 250], [188.7, 255.5], [184.1, 264.9], [168.4, 261], [151.7, 260], [137, 262.4], [122.6, 268], [105.7, 280]] },
  { id: 'oldAdmin', name: 'Old Administration Building (Registrar)', style: 'fins', levels: 3, height: 10.6, source: 'osm', seen: [8, 9], outline: [[165.7, 212.4], [208, 218], [206, 232.6], [163.8, 227]] },
  { id: 'libraryAnnex', name: 'Library Annex (round building)', style: 'fins', levels: 3, height: 10.5, source: 'osm', seen: [9], round: { centre: [212.8, 259], radius: 15.1 } },
  { id: 'civil', name: 'Academic Building 1 (Civil Engineering)', style: 'finsBrick', levels: 3, height: 11.4, source: 'satellite', seen: [9, 12], outline: [[243, 240.7], [307.8, 246.4], [304.2, 286.4], [239.5, 280.7]], court: [[258, 257], [290, 259.6], [288.8, 272.6], [257, 270]], signs: 'civil' },
  { id: 'eme', name: 'Academic Building 2 (EEE and Mechanical Engineering)', style: 'finsBrick', levels: 4, height: 14.6, source: 'osm', seen: [12, 13], outline: [[232.3, 384.2], [290.6, 388.8], [286.5, 440.7], [248.3, 437.7], [247.6, 446.2], [227.5, 444.6]], court: [[252, 402], [276, 404], [274.4, 425], [250.4, 423]], signs: 'eme' },
  { id: 'workshop', name: 'ME Workshop (machine shop)', style: 'sawtooth', levels: 1, height: 5.2, source: 'osm', seen: [13], outline: [[158.4, 380.6], [214.8, 384], [212.6, 420.4], [156.2, 417]] },
  { id: 'centralLibrary', name: 'Central Library (new building)', style: 'library', levels: 3, height: 12, source: 'osm', seen: [11, 12], outline: [[244.4, 294.8], [286.4, 296.5], [285.6, 315.6], [243.6, 313.9]] },
  { id: 'auditorium', name: 'CUET Auditorium', style: 'auditorium', levels: 1, height: 9.6, source: 'osm', seen: [9], hall: [[303, 205.5], [344.1, 208.5], [342.2, 233.8], [301.4, 230.9]], foyer: [[297.5, 205.1], [303, 205.5], [301.4, 230.9], [296.5, 230.6]], porch: [[287.9, 211.9], [297, 212.6], [296.2, 223.7], [287.1, 223]] },
  { id: 'academic5', name: 'Academic Building 5 (Architecture and URP)', style: 'frame', levels: 5, height: 17.2, source: 'osm', seen: [10], outline: [[333, 235.8], [375.2, 237.3], [373.5, 285.8], [332.8, 284.4], [333.2, 272.7], [350.6, 273.3], [351.4, 252.3], [332.4, 251.7]], canopyPoles: [[343.4, 257.6], [343.2, 264.4]] },
];

/** CSE tower: finished floors to the south, bare frame above the north end (folders 11, 13 and 15). */
export const cseTower = {
  id: 'cse', name: 'Academic Building 3 (CSE and ETE)', source: 'satellite', seen: [11, 13, 15],
  // OpenStreetMap has this about 6 m further west, on top of the lane.
  outline: [[300.5, 388], [326.5, 390.4], [321.8, 440], [295.8, 437.6]],
  levels: 8, storey: 3.6, frameLevels: 5, frameFrom: 0.6, // share of the length, from the south end
  porch: [[296.6, 408.4], [298.6, 408.6], [297.6, 420.6], [295.6, 420.4]],
};

/** New academic building: ground beams and column starters (folder 11). */
export const constructionSite = {
  id: 'newAcademicSite', name: 'New academic building (under construction)', source: 'satellite', seen: [11],
  frame: [[306, 353.6], [320, 354], [320, 369.4], [306, 369]], // open beam grid
  deck: [[320, 353], [357.6, 355.4], [356.4, 373.6], [320, 371.4]],
  // materials: order and side from the frames, distance by eye
  heaps: [
    { of: 'gravel', at: [297.6, 331], size: [5.4, 1.5] }, { of: 'gravel', at: [309, 336], size: [3.4, 0.7] },
    { of: 'brickChips', at: [312, 343.6], size: [4.6, 0.9] }, { of: 'earth', at: [294, 345], size: [5, 1.1] },
  ],
  shed: { at: [318.6, 329.6], yaw: 6, size: [7, 3.4] },
  rebar: { at: [311, 330], yaw: 62 },
  pole: [308.4, 329],
};

// ----------------------------------------------- student halls (folders 16-19)

export const halls = [
  { id: 'shamshenNahar', name: 'Shamshen Nahar Khan Hall', style: 'brickHall', levels: 5, height: 17.4, source: 'satellite', seen: [15, 16], outline: [[154.9, 522.5], [201, 534.3], [192.6, 566.8], [146.4, 555]], court: [[160.9, 537.2], [190.9, 544.8], [188.5, 553.9], [158.5, 546.2]] },
  { id: 'tapashiRabeya', name: 'Taposhi Rabeya Hall', style: 'brickHall', levels: 5, height: 17.4, source: 'satellite', seen: [15], outline: [[161.6, 576.7], [212.4, 589.5], [202.5, 623.7], [151.7, 610.9]], court: [[167.6, 593.6], [203.2, 602.6], [200.8, 610.8], [165.2, 601.8]] },
  { id: 'sufiaKamal', name: 'Sufia Kamal Hall', style: 'whiteHall', levels: 4, height: 14.2, source: 'osm', seen: [16], outline: [[85.5, 494.3], [144.7, 508.3], [136.9, 540.6], [77.7, 526]], court: [[88.7, 506.8], [124.2, 515.2], [121.6, 525.7], [86.1, 517.3]], roofSign: 'সুফিয়া কামাল হল' },
  { id: 'muktijoddhaNorth', name: 'Muktijoddha Hall (north block)', style: 'whiteHall', levels: 5, height: 16.8, source: 'satellite', seen: [18], outline: [[-94, 398], [-22.6, 397.6], [-23.4, 410.6], [-94, 411]], portal: [[-73.4, 411], [-61.9, 411], [-61.9, 416.6], [-73.4, 416.6]] },
  { id: 'muktijoddhaSouth', name: 'Muktijoddha Hall (south block)', style: 'whiteHall', levels: 5, height: 16.8, source: 'satellite', outline: [[-94, 353.6], [-22, 353.4], [-22.2, 366], [-94, 366.4]] },
  { id: 'muktijoddhaMiddle', name: 'Muktijoddha Hall (dining and common rooms)', style: 'plain', levels: 2, height: 7.6, source: 'satellite', outline: [[-81, 371.6], [-33, 371.6], [-33, 386.6], [-81, 387]] },
  { id: 'muktijoddhaLink', name: 'Muktijoddha Hall (link)', style: 'plain', levels: 4, height: 13.4, source: 'satellite', outline: [[-63.6, 366], [-57.6, 366], [-57.6, 398], [-63.6, 398]] },
  { id: 'abuSayed', name: 'Shahid Abu Sayed Hall', style: 'whiteHall', levels: 5, height: 17, source: 'osm', seen: [19], outline: [[-178.6, 360], [-113, 369], [-119.2, 414], [-184.9, 405]], court: [[-169.3, 375], [-126, 381], [-127.8, 393.6], [-171.1, 387.6]], pilotis: true },
];

/** Walls, gates and murals along Sufia Kamal Hall Road; west to east. Frames give the order and side. */
export const hallFrontage = {
  source: 'frames', seen: [16],
  sufiaKamal: {
    wall: [[77.7, 468.5], [117.4, 486.7]], gate: [[117.4, 486.7], [121.9, 488.8]],
    guardhouse: [[121.9, 488.8], [134.6, 494.6]], wallEast: [[134.6, 494.6], [147.5, 500]],
    laneWall: [[147.5, 500], [150.4, 501.2], [152, 503.2], [151.8, 506.4], [146.2, 526.2], [138.4, 555]],
    portrait: 107.4, sign: 113.2, // east of the gate datum, along the wall
  },
  shamshenNahar: {
    booth: { at: [160.9, 507.2], radius: 2.1 },
    wall: [[162.4, 507.1], [181, 514.6]], gate: [[181, 514.6], [191, 518.6]],
    guardhouse: [[191, 518.6], [194.2, 519.9]], wallEast: [[194.2, 519.9], [208, 525.4]],
  },
  poles: [[116, 484.2], [146, 497], [172, 508.2], [84, 469.2], [60, 458.6], [34, 445.6], [186, 505.4]],
  sign: { text: 'সুফিয়া কামাল হল', at: [10, 433.4], yaw: 24 }, // green board at the main road (folder 17)
};

// ------------------------------------- playground and gymnasium (folders 18, 19)

export const playground = {
  name: 'CUET Central Field', source: 'satellite', seen: [17, 18, 19],
  // [east, north, width]; every goal mouth runs east-west
  goals: [[-67.2, 642.4, 7.3], [-95, 445, 7.3], [-128.5, 488, 7.3]],
  walls: [
    { source: 'frames', path: [[-106, 425], [-64.6, 425.6], [-24.6, 426.4]], height: 0.75 },
    { source: 'frames', path: [[-108, 428.8], [-64.6, 429], [-25.6, 429.4]], height: 0.4 },
    { source: 'satellite', path: [[-145.4, 463], [-145.6, 646]], height: 0.9 },
    { source: 'frames', path: [[-25, 430], [-28.6, 646]], height: 0.4 },
  ],
  floodlights: { source: 'frames', at: [[-60, 427.4], [-26.8, 500], [-28, 580], [-143, 540]] },
  signpost: { source: 'frames', at: [-13.8, 428.6], yaw: 200, lines: ['শেখ রাসেল হল', 'চুয়েট স্কুল এন্ড কলেজ'] },
  bins: { source: 'frames', red: [[-20.4, 426.2]], blue: [[-6.2, 441.4]] },
};

export const gymnasium = {
  id: 'gymnasium', name: 'CUET Gymnasium', source: 'osm', seen: [18, 19], height: 11.4, split: 4.4,
  outline: [[-140.6, 426.7], [-119.4, 429.8], [-124.9, 459.5], [-144.6, 457.1]], // south-west corner first, anticlockwise
};

/** Known from above only (or as a distant shape in the frames): plain massing. */
export const northContext = [
  { id: 'curvedBuilding', name: 'Curved building under construction (unnamed on the maps)', levels: 2, height: 9, roof: 'darkRoof', source: 'satellite', outline: [[42.8, 380], [56.7, 371.5], [61, 376], [68, 381], [78.8, 383], [88, 381.5], [95, 377], [102.3, 368], [112.6, 376], [106, 386], [95, 394], [78.8, 397], [62, 395], [50, 389]] },
  { id: 'newHall', name: 'Hall under construction north of Sufia Kamal Hall', levels: 5, height: 16, source: 'satellite', outline: [[69.9, 580.8], [76, 557.5], [86.5, 556.5], [99.6, 541], [108.6, 542], [121, 560], [136.8, 565], [129.3, 611], [74.7, 598], [78, 583.6]] },
  { id: 'dormitoryTower', name: 'Teachers\' dormitory tower', levels: 12, height: 42, source: 'satellite', seen: [18, 19], outline: [[-128, 665], [-101, 665], [-101, 688], [-128, 688]] },
  { id: 'waterTower', name: 'Water tower', levels: 1, height: 20, source: 'osm', round: { centre: [56.4, 547.8], radius: 5.9 } },
  { id: 'mosque', name: 'CUET Central Mosque', levels: 1, height: 6, source: 'satellite', outline: [[-52.6, 284], [-26.4, 284], [-26.4, 320], [-52.6, 320]] },
  { id: 'substation', name: 'CUET Sub-station', levels: 1, height: 4, source: 'osm', outline: [[26.9, 399.8], [59, 419.9], [53, 429], [22.1, 407.4]] },
  { id: 'earthquakeInstitute', name: 'Institute of Earthquake Engineering Research', levels: 2, height: 7, source: 'osm', outline: [[323, 293], [349, 292.4], [348.3, 305.7], [322.7, 304.5]] },
  { id: 'canteen3', name: 'CUET Canteen 3', levels: 1, height: 3.6, source: 'osm', outline: [[351.8, 295.1], [364.6, 295.5], [364.4, 301], [351.7, 300.7]] },
  { id: 'schoolEast', name: 'CUET School & College', levels: 2, height: 7, source: 'osm', outline: [[-205.5, 498.2], [-160.4, 501.5], [-161.7, 519.1], [-206.8, 515.8]] },
  { id: 'schoolNorth', name: 'CUET School & College', levels: 1, height: 4, source: 'osm', outline: [[-237.4, 549.1], [-162.7, 555.8], [-163.5, 565.1], [-241.7, 558.2]] },
  { id: 'qkHallNorth', name: 'Dr. Qudrat-E-Khuda Hall', levels: 4, height: 13, source: 'osm', outline: [[-187.2, 304], [-188, 313.2], [-212, 310.9], [-210.6, 296], [-167.7, 297.3], [-125.6, 301.2], [-126.4, 309.6]] },
  { id: 'tareqHudaHall', name: 'Shaheed Tareq Huda Hall', levels: 4, height: 13, source: 'osm', outline: [[-165.7, 238], [-149.4, 236.8], [-102.9, 240.8], [-103.7, 250.2], [-161.6, 245.3]] },
  { id: 'tareqHudaSouth', name: 'Shaheed Tareq Huda Hall (south block)', levels: 4, height: 13, source: 'osm', outline: [[-204.8, 214.3], [-135.7, 220.2], [-136.6, 230.2], [-205.7, 224.3]] },
  { id: 'shahHallNorth', name: 'Shaheed Mohammad Shah Hall', levels: 4, height: 13, source: 'osm', outline: [[-172.5, 167.5], [-112.5, 172.8], [-113.5, 182.7], [-173, 177.2]] },
  { id: 'shahHallSouth', name: 'Shaheed Mohammad Shah Hall (south block)', levels: 4, height: 13, source: 'osm', outline: [[-217.5, 146.3], [-146.9, 152.9], [-147.9, 163.4], [-218.5, 156.2]] },
];

/** Tree cover for the north and east campus, drawn with lighter trees than `canopy`. */
export const northCanopy = [
  { id: 'academicRoadSouth', spacing: 8, outline: [[118, 184], [210, 182], [282, 190], [284, 226], [242, 226], [226, 212], [200, 198], [165, 199], [148, 205], [118, 208]] },
  { id: 'galleryBank', spacing: 6.5, outline: [[106.6, 221.6], [139, 221], [139, 226], [126, 226], [124, 230], [106, 236]] },
  { id: 'oldAdminWest', spacing: 7.5, outline: [[145.6, 217], [161, 212], [161, 226], [146, 225]] },
  { id: 'walkwayWood', spacing: 7, outline: [[90, 229], [98.6, 229], [100, 262], [92, 268]] },
  { id: 'walkwayNorth', spacing: 7, outline: [[106.4, 244], [124, 239], [160, 242], [186, 238], [186, 246], [140, 246], [108, 258]] },
  { id: 'hillNorth', spacing: 9, outline: [[88, 290], [130, 274], [190, 273], [215, 280], [229, 294], [226, 350], [215, 378], [165, 376], [160, 330], [130, 312], [88, 318]] },
  { id: 'mainRoadEast', spacing: 8.5, outline: [[7, 290], [40, 292], [60, 304], [60, 318], [40, 334], [26, 352], [5, 352]] },
  { id: 'mainRoadWest', spacing: 7, outline: [[-20, 288], [-14, 288], [-14.5, 410], [-20, 410]] },
  { id: 'mosqueWest', spacing: 8.5, outline: [[-98, 290], [-58, 288], [-58, 344], [-98, 346]] },
  { id: 'qkWood', spacing: 9, outline: [[-180, 318], [-120, 324], [-120, 352], [-180, 350]] },
  { id: 'civilSouth', spacing: 5, outline: [[244, 235.4], [300, 239.6], [300, 244], [244, 239]] },
  { id: 'auditoriumSouth', spacing: 8.5, outline: [[288, 206], [294, 204], [346, 204], [350, 232], [380, 236], [382, 190], [330, 180], [288, 188]] },
  { id: 'libraryNorth', spacing: 8, outline: [[238, 322], [286, 324], [276, 346], [280, 370], [286, 383], [231, 379], [235, 340]] },
  { id: 'workshopSouth', spacing: 9, outline: [[166, 330], [222, 352], [219, 378], [166, 376]] },
  { id: 'workshopRoadside', spacing: 5, outline: [[215.4, 388], [218.6, 388], [216.6, 446], [213, 446]] },
  { id: 'workshopNorth', spacing: 9, outline: [[150, 426], [212, 428], [214, 450], [204, 484], [194, 500], [150, 484], [96, 460], [66, 440], [70, 406], [146, 414]] },
  { id: 'emeNorth', spacing: 8.5, outline: [[222, 457], [284, 457], [294, 480], [270, 516], [216, 508], [211, 494]] },
  { id: 'hallRoadNorth', spacing: 7.5, outline: [[8, 436], [36, 450], [66, 484], [74, 474], [84, 490], [74, 530], [60, 536], [40, 505], [8, 500]] },
  { id: 'waterTowerWood', spacing: 9, outline: [[4, 560], [48, 560], [66, 565], [64, 625], [4, 620]] },
  { id: 'hallsNorth', spacing: 9.5, outline: [[4, 632], [60, 634], [140, 624], [216, 634], [216, 690], [4, 690]] },
  { id: 'hallsInner', spacing: 6.5, outline: [[161, 511], [178, 517.6], [178, 525], [160, 519]] },
  { id: 'fieldEast', spacing: 7, outline: [[-24.4, 442], [-14, 442], [-14, 648], [-26, 648]] },
  { id: 'fieldNorth', spacing: 8, outline: [[-146, 655], [-16, 657], [-16, 672], [-146, 664]] },
  { id: 'fieldSouthWest', spacing: 6.5, outline: [[-108, 422.4], [-78, 423], [-78, 428], [-108, 428]] },
  { id: 'fieldSouthEast', spacing: 6.5, outline: [[-48, 423.6], [-22, 424], [-23, 429], [-48, 428.6]] },
  { id: 'fieldWest', spacing: 8.5, outline: [[-163, 425], [-153, 425], [-155, 640], [-163, 640]] },
  { id: 'schoolSouth', spacing: 10, outline: [[-236, 424], [-164, 424], [-164, 494], [-236, 490]] },
  { id: 'rubberHillEast', spacing: 12, outline: [[330, 398], [424, 396], [424, 712], [240, 712], [230, 560], [262, 545], [300, 480], [326, 446]] },
  { id: 'rubberHillSouth', spacing: 12, outline: [[382, 180], [424, 180], [424, 396], [366, 380], [364, 308], [380, 306]] },
];
// Ashoka and mango trees that line the roads: [east, north, size].
export const northRowTrees = { source: 'frames', seen: [9, 13, 18], at: [[242.6, 232.8, 0.9], [226, 226.4, 1.1], [-88, 432.6, 1.1], [-56, 432.4, 1], [-114, 424.4, 1.1], [-150.8, 430, 1], [147, 220.4, 1], [325, 268, 0.7]] };
export const northLargeTrees = [
  { id: 'academicRainTree', source: 'frames', seen: [9], trunk: [205, 197], crown: [203, 202], radius: 11, height: 13 },
  { id: 'chottorRainTree', source: 'frames', seen: [17], trunk: [5.4, 435], crown: [6, 437], radius: 10, height: 12.5 },
  { id: 'chottorWestTree', source: 'frames', seen: [17, 18], trunk: [-17.4, 429], crown: [-17, 432], radius: 8.5, height: 11.5 },
];

export const water = [
  { id: 'hallPond', name: 'Pond beside Sufia Kamal Hall Road', source: 'osm', seen: [17], outline: [[7.6, 469.6], [23.6, 488.6], [43, 498.8], [56.5, 497.5], [62.8, 489], [31, 451.4], [16, 448.1], [8.5, 448.2], [6.6, 462.8]] },
  { id: 'dormitoryPond', name: 'Dormitory Pond', source: 'satellite', context: true, outline: [[-226, 602], [-200, 600], [-172, 598], [-168, 620], [-166, 640], [-200, 641], [-228, 640]] },
  { id: 'cuetLake', name: 'CUET Lake', source: 'satellite', context: true, outline: [[18, 106], [27, 108], [29.6, 119], [29, 129], [36, 134], [35, 150], [31, 160], [33, 169], [27, 168], [20, 158], [17, 140], [19, 126], [15, 116]] },
];

// Campus boundary beyond the brick walls beside the gate.
export const boundary = [
  { id: 'southWest', source: 'satellite', path: [[-177, -33.2], [-140, -27.6], [-100, -22.6], [-60, -17.6], [-39.7, -15.8], [-33, -14.6]] },
  { id: 'southEast', source: 'satellite', path: [[32.9, -10.3], [45, -9], [60, -7.2], [80, -5], [110, -2], [140, -1], [162, -0.8], [190, 1], [222, 3], [245, 5.4], [270, 8], [300, 10.6], [312, 16], [331, 27]] },
];

export const street = {
  utilityPoles: { source: 'satellite', seen: [2, 3], at: [[-22.6, -13.6], [19.6, -11.8], [178.6, 3.4], [219, 4.6]] },
  streetLights: { source: 'frames', seen: [3, 4], at: [[178, 58], [203.4, 18.6], [230, 26]] },
  bins: { source: 'frames', seen: [2, 4], blue: [[1.6, -13.4]], orange: [[195.2, 64.2]] },
  barriers: { source: 'frames', seen: [2, 3], at: [[-6.6, -7.6, 12], [-1.7, 7.5, -8], [1.5, 8.6, 14]] },
  postBox: { source: 'frames', seen: [3], at: [57.4, 29.4] },
};

/*
 * Ground covered by trees in the satellite images. Areas are traced; the
 * trunks inside them are not surveyed, only spread evenly.
 */
export const canopy = [
  { id: 'west', spacing: 7.5, outline: [[-68, 4], [-36, -8], [-21, 0], [-10, 10], [-10, 60], [-24, 60], [-25, 38], [-46, 34], [-68, 14]] },
  { id: 'northWest', spacing: 8, outline: [[-60, 68], [-38, 68], [-38, 98], [-12, 98], [-12, 132], [-30, 136], [-54, 137], [-60, 150]] },
  { id: 'behindCanteen', spacing: 8, outline: [[-90, 140], [-62, 150], [-56, 164], [-46, 166], [-46, 155], [-58, 150], [-58, 140], [-86, 116]] },
  { id: 'southWood', spacing: 7.5, outline: [[16, 13], [30, 8], [38, 2], [60, 2], [66, 12], [100, 18], [100, 1], [132, 3], [150, 4], [152, 47], [108, 41], [75, 38], [55, 31], [30, 19]] },
  { id: 'northWood', spacing: 7.5, outline: [[9, 18], [28, 29], [52, 40], [72, 47], [108, 50], [150, 56], [130, 57], [128, 80], [100, 84], [72, 84], [46, 82], [24, 82], [8, 80]] },
  { id: 'lakeWood', spacing: 8, outline: [[46, 108], [98, 104], [120, 116], [118, 170], [40, 172], [38, 132]] },
  { id: 'lakeWest', spacing: 7.5, outline: [[8, 92], [22, 86], [27, 104], [14, 104], [16, 130], [14, 165], [8, 168]] },
  { id: 'northEast', spacing: 8, outline: [[214, 122], [228, 108], [254, 104], [256, 72], [260, 96], [288, 98], [280, 150], [214, 150]] },
  { id: 'east', spacing: 8, outline: [[328, 44], [334, 20], [372, 10], [374, 120], [334, 100]] },
  { id: 'highwaySouth', spacing: 9, outline: [[18, -30], [70, -26], [166, -20], [164, -72], [120, -60], [20, -56]] },
  { id: 'fenceEast', spacing: 5, outline: [[220, 26], [227, 24], [222, 49], [219, 49]] },
  { id: 'courtWest', spacing: 8, outline: [[-92, 180], [-60, 180], [-58, 210], [-92, 207]] },
  { id: 'tscFront', spacing: 8, outline: [[-88, 222], [-62, 224], [-62, 242], [-88, 240]] },
  { id: 'roundaboutEast', spacing: 7.5, outline: [[13, 176], [44, 180], [118, 182], [110, 211], [60, 208], [26, 206], [14, 200]] },
  { id: 'adminWest', spacing: 7, outline: [[11, 218], [48, 219], [49, 236], [38, 246], [36, 280], [11, 280]] },
  { id: 'adminEast', spacing: 7, outline: [[86, 221], [112, 222], [112, 262], [91, 262]] },
  { id: 'adminGarden', spacing: 6.5, outline: [[58, 218], [76, 218], [76, 232], [60, 231]] },
  { id: 'gardenEast', spacing: 5.5, outline: [[206, 28], [212, 28], [212, 47], [206, 47]] },
];

/** Trees that matter to the view. `crown` is the spread's centre, traced from above. */
export const largeTrees = [
  { id: 'yardRainTree', source: 'satellite', seen: [6, 7], trunk: [-12.7, 156.6], crown: [-18.5, 168], radius: 13, height: 12.5 },
  { id: 'canteenTree', source: 'frames', seen: [6], trunk: [-26.6, 156], crown: [-28, 150], radius: 9, height: 12 },
  { id: 'roadRainTree', source: 'satellite', seen: [7], trunk: [-14, 235], crown: [-15, 233], radius: 11.5, height: 13 },
  { id: 'courtRainTree', source: 'satellite', seen: [7], trunk: [-38.6, 213], crown: [-38.4, 213.4], radius: 9.5, height: 12 },
];
// Row between the footpath and the Medical Centre: [east, north, size].
export const rowTrees = { source: 'frames', seen: [5], at: [[-10.3, 71, 1], [-10.3, 76.4, 1.1], [-10.4, 81.2, 0.95], [-10.4, 89.6, 1.1], [-11, 99, 1.1], [-11.6, 106, 1], [-11.4, 119, 1.1], [-11.9, 127, 1], [-11.8, 135, 1.1]] };

/*
 * In the frames, but left out because no source shows where they are:
 *   - the red-roofed kiosk and the sculpture in folder 01
 *   - the yellow building and billboard beyond the shops in folder 02
 *   - the small sheds beyond the post office in folder 03
 *   - the red-and-white buildings beyond the court in folder 07 (halls to the
 *     west, seen only as fragments between trees)
 *   - the bicycle cart and temporary site stores in folders 09 and 11
 *   - the interiors in folder 14
 */
